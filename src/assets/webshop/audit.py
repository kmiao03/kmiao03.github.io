"""Read pinned WebShop files from a local git clone. Python 3.8+, stdlib only.

    python -X utf8 audit.py /path/to/WebShop > results.json

Runs selected source functions from the trusted upstream revision. Does not
import training stacks, download weights, write to the clone or fit models.
"""
import argparse
import ast
import contextlib
import hashlib
from collections import Counter, defaultdict
import io
import json
import math
from pathlib import Path
import random
import subprocess
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch
from zipfile import ZipFile

REV = '64fa2a5c15c7daa698b9ac93f5bb5437b634c9bd'
SPLITS = ('train', 'validation', 'test')


def read(name):
    return subprocess.check_output(['git', '--no-replace-objects', '-C', str(repo),
                                    'show', REV + ':baseline_models/' + name])


def code(name):
    return read(name + '.py').decode('utf8')


def load_functions(text, names, **scope):
    # Preserve function bodies. Avoid imports, global tokenizer and training setup.
    tree = ast.parse(text)
    tree.body = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in names]
    scope.update(json=json, random=random, argparse=argparse)
    exec(compile(tree, '<upstream>', 'exec'), scope)
    return scope


def split(i):
    return 'test' if i < 500 else 'validation' if i < 1500 else 'train'


def synthetic_control(rows, goals, positions):
    """A deliberately count-fitted counterexample. Never use as an evaluation split.

    Change the ORDER of instruction keys, never the trajectory archive. Restrict
    all swaps to goal texts with one index and at most one archived trajectory.
    Keep validation fixed. Verify totals by routing again from the new order.
    """
    freq = Counter(g for g, _, _ in rows)
    pools = defaultdict(list)
    for g, searches, clicks in rows:
        if len(positions[g]) == freq[g] == 1:
            i = positions[g][0]
            pools[split(i), searches].append((clicks, i))
    blank = [i for i, g in enumerate(goals) if i >= 1500 and not freq[g] and len(positions[g]) == 1]
    out = sorted(pools['train', 2])[:2] + [(0, i) for i in blank[:2]]
    incoming = sorted(pools['test', 1], reverse=True)[:4]
    swaps = [(a[1], b[1]) for a, b in zip(out, incoming)]
    original = sum(c for g, q, c in rows if positions[g][0] >= 1500)
    need = 9558 - original - sum(c for c, i in incoming) + sum(c for c, i in out)
    options = []
    for q in sorted(set(q for g, q, c in rows)):
        left = sorted(pools['train', q])[2 if q == 2 else 0:]
        right = sorted(pools['test', q], reverse=True)[4 if q == 1 else 0:]
        options.extend((b-a, i, j) for (a, i), (b, j) in zip(left, right) if b > a)
    for delta, i, j in sorted(options, reverse=True):
        if delta <= need:
            swaps.append((i, j))
            need -= delta
    assert need == 0
    permuted = list(goals)
    for i, j in swaps:
        assert i >= 1500 and j < 500
        permuted[i], permuted[j] = permuted[j], permuted[i]
    assert Counter(permuted) == Counter(goals) and permuted[500:1500] == goals[500:1500]
    first = {}
    for i, g in enumerate(permuted):
        first.setdefault(g, i)
    train = [(g, q, c) for g, q, c in rows if first[g] >= 1500]
    totals = [len(train), sum(q for g, q, c in train), sum(c for g, q, c in train)]
    assert totals == [1012, 1421, 9558]
    return dict(warning='Deliberately fitted counterexample. Not the published order.',
                represented_test_keys=len(set(permuted[:500]) & set(freq)),
                train_test_index_swaps=len(swaps), train_trajectories_searches_clicks=totals,
                swap_list_sha256=hashlib.sha256(json.dumps(swaps).encode()).hexdigest())


def search_runs(src, data):
    runs, stats = {}, {}
    for boundary, raw in [(False, False), (True, False), (False, True), (True, True)]:
        label = ('both' if raw else 'boundary') if boundary else ('raw' if raw else 'released')
        text = src
        if boundary:
            text = text.replace('range(500, len(human_goals))', 'range(1500, len(human_goals))')
        if raw:
            text = text.replace('        goal = process_goal(goal)\n', '')
            text = text.replace('goals_.append(goal)', 'goals_.append(process_goal(goal))')
        assert ('range(1500, len(human_goals))' in text) == boundary
        assert ('goals_.append(process_goal(goal))' in text) == raw
        funcs = load_functions(text, {'get_data', 'process_goal', 'process_str'},
                               PATH=data / 'goal_query_map.json', HUMAN_GOAL_PATH=data / 'human_goals.json')
        pairs = {}
        for part in SPLITS:
            x, y = funcs['get_data'](part)
            assert len(x) == len(y)
            pairs[part] = Counter(zip(x, y))
        runs[label] = pairs
        row = {p: sum(pairs[p].values()) for p in SPLITS}
        row['dev_pairs_in_train'] = sum((pairs['validation'] & pairs['train']).values())
        row['test_pairs_in_train'] = sum((pairs['test'] & pairs['train']).values())
        sets = [set(g for g, _ in pairs[p]) for p in SPLITS]
        row['normalized_goal_intersections_train_dev_train_test_dev_test'] = [
            len(sets[i] & sets[j]) for i, j in [(0, 1), (0, 2), (1, 2)]]
        stats[label] = row
    return runs, stats, funcs


def archive_check(data, src, runs, f):
    goals = json.loads((data / 'human_goals.json').read_text(encoding='utf8'))
    mapping = json.loads((data / 'goal_query_map.json').read_text(encoding='utf8'))
    positions = defaultdict(list)
    for i, goal in enumerate(goals):
        positions[goal].append(i)
    norm, clean = f['process_goal'], f['process_str']
    assert set(mapping) <= set(positions)
    dropped = {g for g in mapping if norm(g) not in positions}
    assert all(g.rstrip() == norm(g) != g for g in dropped)
    choices = load_functions(src, {'process_goal', 'process', 'get_data'},
                             PATH=data / 'trajs.jsonl', HUMAN_GOAL_PATH=data / 'human_goals.json')
    with ZipFile(io.BytesIO(read('data/il_trajs_finalized_images.zip'))) as z:
        choices['PATH'].write_bytes(z.read('il_trajs_finalized_images.jsonl'))

    # Independently reconstruct examples from the action strings in archive order.
    counts = {part: Counter() for part in SPLITS}
    archive = {part: Counter() for part in SPLITS}
    clicks = {part: Counter() for part in SPLITS}
    raw_goals = {part: set() for part in SPLITS}
    affected, outside, tail, seen, rows = [], [], [], set(), []
    for line in choices['PATH'].read_bytes().splitlines():
        r = json.loads(line)
        n = len(r['actions'])
        assert all(len(r[field]) == n for field in
                   ['states', 'action_idxs', 'available_actions', 'images', 'actions_translate'])
        state = r['states'][0]
        g = choices['process_goal'](state)
        ids = positions[g]
        part = split(ids[0])
        raw_goals[part].add(g)
        c = counts[part]
        c['trajectories'] += 1
        c['steps'] += n
        num_search = 0
        for i, action in enumerate(r['actions']):
            idx, options = r['action_idxs'][i], r['available_actions'][i]
            assert (idx == -1) == action.startswith('search[')
            if action.startswith('search['):
                assert action.endswith(']')
                archive[part][norm(g), clean(action[7:-1])] += 1
                num_search += 1
            else:
                assert action.startswith('click[') and 0 <= idx < len(options)
                assert r['actions_translate'][i] == options[idx]
                c['reduced_candidate_rows'] += len(options) > 20
                process = choices['process']
                clicks[part][process(r['states'][i]), process(r['actions_translate'][i])] += 1
        assert num_search > 0
        rows.append((g, num_search, n - num_search))
        if g in dropped:
            assert ', and price lower than' in state.lower() and norm(state) == g
            seen.add(g)
            affected.append(num_search)
            tail.append((len(g), state.lower().split(', and price lower than')[0][-25:] + ', and price lower than…'))
        if part != 'train':
            outside.append(n - num_search)
            if ids[-1] >= 1500:
                c['can_move_to_train'] += 1
                c['movable_clicks'] += n - num_search

    assert seen == dropped
    for p in SPLITS:
        assert archive[p] == runs['both'][p], 'Search pair mismatch: ' + p
        # Compare returned labels to every archived click, including duplicates.
        with contextlib.redirect_stdout(io.StringIO()):
            states, actions, labels, sizes, images = choices['get_data']('eval' if p == 'validation' else p)
        assert len(states) == len(labels) == len(sizes) == len(images)
        assert max(sizes) <= 20
        output, offset = Counter(), 0
        for s, i, size in zip(states, labels, sizes):
            assert 0 <= i < size
            output[s, actions[offset + i]] += 1
            offset += size
        assert offset == len(actions) and output == clicks[p], 'Click mismatch: ' + p
        counts[p].update(dict(distinct_goal_keys=len(raw_goals[p]), searches=sum(archive[p].values()),
                              distinct_search_pairs=len(archive[p]), choice_labels=len(labels)))
        assert len(labels) + sum(archive[p].values()) == counts[p]['steps']

    # Sensitivity to routing repeated strings. Each row may go to any one
    # position with the same goal key. This bound need not be attainable.
    bound = counts['train']['choice_labels'] + sum(c['movable_clicks'] for c in counts.values())
    ii = json.loads(read('data/items_human_ins.json'))
    filtered = [x['instruction'] for rows in ii.values() for x in rows if x['instruction_attributes']]
    key = lambda x: x.strip('.').lower().replace('"', '').replace("'", '')
    assert Counter(map(key, filtered)) == Counter(goals)
    result = dict(archive=counts, choice_upper_bound_same_keys=bound,
                  min_searches_per_trajectory=min(q for g, q, c in rows),
                  two_largest_outside_click_counts=sorted(outside, reverse=True)[:2],
                  first_500_distinct=len(set(goals[:500])),
                  missing_first_500_texts=len(set(goals[:500]) - raw_goals['test']),
                  test_and_train_index_texts=len(set(goals[:500]) & set(goals[1500:])),
                  dev_and_train_index_texts=len(set(goals[500:1500]) & set(goals[1500:])),
                  search_keys=len(mapping), repeated_queried_keys=sum(len(positions[g]) > 1 for g in mapping),
                  instructions_retained=len(filtered), instructions_total=sum(map(len, ii.values())),
                  whitespace=dict(keys=len(dropped), trajectories=len(affected), pairs=sum(affected),
                                  example_suffix=min(tail)[1]))
    result['synthetic_control'] = synthetic_control(rows, goals, positions)
    # Exploratory comparison only. A cached query is not evidence of a training run.
    pred = defaultdict(list)
    for g, guesses in json.loads(read('data/goal_query_predict.json')).items():
        pred[key(g)].append(guesses[0])
    result['cached_top1'] = {}
    for part in SPLITS:
        keys = raw_goals[part]
        assert all(len(pred[k]) == 1 for k in keys)
        comparisons = [[clean(pred[k][0]) == clean(q) for q in mapping[k]] for k in keys]
        result['cached_top1'][part] = dict(all_queries=sum(map(sum, comparisons)),
            query_count=sum(map(len, comparisons)), first_listed=sum(row[0] for row in comparisons),
            goals=len(keys), any_match=sum(map(any, comparisons)))
    return result

def probe_flags(text, argv):
    # SchedulerType is unrelated to the options under test. Its default is 'linear'.
    with patch.object(sys, 'argv', ['probe'] + argv):
        keys = next((ast.literal_eval(n.value) for n in ast.parse(text).body
                     if isinstance(n, ast.Assign) and getattr(n.targets[0], 'id', '') == 'task_to_keys'), {})
        return load_functions(text, {'parse_args'}, SchedulerType=str, task_to_keys=keys)['parse_args']()


def code_checks(choice, n):
    test = code('test')
    parsed = probe_flags(test, ['--bart', '0', '--image', '0', '--softmax', '0', '--mem', '0'])
    defaults = probe_flags(choice, ['--pretrain', '0'])
    tree = ast.parse(choice)
    config_call, = [x for x in ast.walk(tree) if isinstance(x, ast.Call)
                    and getattr(x.func, 'id', '') == 'BertConfigForWebshop']
    kwargs = {kw.arg: getattr(defaults, kw.value.attr) for kw in config_call.keywords}
    # Stand-in for the HF base class only. Inspect which argument actually binds.
    class Base:
        def __init__(self, **extra):
            self.__dict__.update(extra)
    model = ast.parse(code('models/bert'))
    cls = next(x for x in model.body if getattr(x, 'name', '') == 'BertConfigForWebshop')
    scope = {'PretrainedConfig': Base}
    exec(compile(ast.Module(body=[cls], type_ignores=[]), '<config>', 'exec'), scope)
    cfg = scope[cls.name](**kwargs)
    branch = next(x for x in ast.walk(model) if isinstance(x, ast.If)
                  and getattr(x.test, 'attr', '') == 'pretrained_bert')
    assert 'from_pretrained' in ast.dump(branch.body[0])
    # Replay the optimizer guard, not the neural net, for one device, no resumption.
    guard, = [x.test for x in ast.walk(tree) if isinstance(x, ast.If)
              and 'gradient_accumulation_steps' in ast.dump(x.test)]
    predicate = compile(ast.Expression(guard), '<guard>', 'eval')
    b, k, epochs = defaults.per_device_train_batch_size, defaults.gradient_accumulation_steps, defaults.num_train_epochs
    batches = range(math.ceil(n / b))
    budget = epochs * math.ceil(len(batches) / k)
    updates, visited, groups = 0, [], []
    for epoch in range(epochs):
        previous = -1
        for step in batches:
            if eval(predicate, dict(step=step, args=defaults, train_dataloader=batches)):
                groups.append(step - previous)
                previous = step
                updates += 1
            if updates >= budget:
                break
        visited.append(step + 1)
    # The search branch can execute with a fake five-beam model and no tensors.
    def beams(*args, **kwargs):
        assert kwargs['num_return_sequences'] == kwargs['num_beams'] == 5
        return ['q0', 'q1', 'q2', 'q3', 'q4']
    pred = load_functions(test, {'predict'}, process_goal=str, bart_predict=beams, random=random)['predict']
    output = pred('instruction', {'valid': ['search[x]']}, None, bart_model=object())
    flags = ('bart', 'image', 'softmax', 'mem')
    original = probe_flags(test, [])
    assert 'query = query[0]' in test
    return dict(zero_flags={k: getattr(parsed, k) for k in flags},
                default_flags={k: getattr(original, k) for k in flags},
                pretrain_zero_kwargs=kwargs, use_pretrained_branch=cfg.pretrained_bert,
                beam_probe=output, batch=b, accumulation=k, epochs=epochs,
                steps_budget=budget, updates=updates, first_group_sizes=groups[:3],
                batch_visits_by_epoch=visited, missed_batch_visits=epochs*len(batches)-sum(visited))


def main():
    with TemporaryDirectory() as tmp:
        data = Path(tmp)
        for name in ('goal_query_map.json', 'human_goals.json'):
            (data / name).write_bytes(read('data/' + name))
        choice = code('train_choice_il')
        runs, stats, funcs = search_runs(code('train_search_il'), data)
        result = dict(revision=REV, search=stats)
        result.update(archive_check(data, choice, runs, funcs))
        result['probes'] = code_checks(choice, result['archive']['train']['choice_labels'])
        result['checks'] = 'PASS: normalized search pairs (both fixes) and released choice labels match archive by split with multiplicity'
        print(json.dumps(result, indent=2, sort_keys=True))


if __name__ == '__main__':
    if not __debug__:
        raise RuntimeError('Run without -O. Assertions verify the archive.')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('repo', type=Path, help='local git clone containing ' + REV)
    repo = parser.parse_args().repo.resolve()
    main()

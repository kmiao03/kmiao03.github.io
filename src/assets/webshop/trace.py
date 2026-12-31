"""Print the 329th shopping trip from a local clone or the reproduction kit.
python trace.py reproduction/WebShop-64fa2a5/data/WebShop.bundle
"""
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile

REV = "64fa2a5c15c7daa698b9ac93f5bb5437b634c9bd"


def trace(repo):
    def read(name):
        return subprocess.check_output(["git", "--no-replace-objects", "-C", str(repo),
                                        "show", REV+":baseline_models/data/"+name])

    with zipfile.ZipFile(io.BytesIO(read("il_trajs_finalized_images.zip"))) as z:
        row = json.loads(z.read("il_trajs_finalized_images.jsonl").splitlines()[328])
    goal = row["states"][0].splitlines()[2]
    key = goal.lower().replace("'", "").strip().split(", and price lower than")[0]
    goals = json.loads(read("human_goals.json"))
    queries = json.loads(read("goal_query_map.json"))
    assert goals.index(key) == 1557 and key.endswith(" ") and key.strip() not in goals
    assert row["actions"][0] == "search[" + queries[key][0] + "]"
    assert len(row["actions"]) == 33 and row["actions"][1] == row["actions"][27]
    assert row["actions"][-1] == "click[buy now]"
    assert row["action_idxs"][0] == -1
    for i in range(1, 33):
        index = row["action_idxs"][i]
        assert index >= 0 and row["actions"][i].startswith("click[")
        assert row["available_actions"][i][index] == row["actions_translate"][i]
    return {"line": 329, "goal": goal, "stored_key": key, "index": goals.index(key),
            "actions": row["actions"], "translated": row["actions_translate"]}


if __name__ == "__main__":
    path = Path(sys.argv[1]).resolve()
    with tempfile.TemporaryDirectory() as tmp:
        if path.is_file():
            repo = Path(tmp)/"WebShop"
            subprocess.run(["git","clone","--quiet","--no-checkout",str(path),str(repo)],check=True)
        else:
            repo = path
        print(json.dumps(trace(repo), indent=2))

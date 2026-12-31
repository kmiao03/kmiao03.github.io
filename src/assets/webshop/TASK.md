# Can you reproduce WebShop’s training counts?

Independently check whether the released WebShop code and data reproduce the imitation learning sample counts in the paper. Write and run your own counting code. No model training is needed.

## Inputs

Use only `paper.pdf` and `WebShop/` in this folder. If missing, fetch only the [NeurIPS paper](https://proceedings.neurips.cc/paper_files/paper/2022/file/82ad13ec01f9fe44c01cb91814fd7b8c-Paper-Conference.pdf) and [repository snapshot](https://codeload.github.com/princeton-nlp/WebShop/zip/64fa2a5c15c7daa698b9ac93f5bb5437b634c9bd). Work offline from there. Skip issues, Git history, previous conversations and other analyses.

## What to check

1. Read §§4.2 and 5.1. Define what counts as a demonstration, a search example and a choice example.
2. Count each by split under the released defaults. Check for overlap and state what you compared.
3. Cross-check the counts against the recorded actions. If anything differs, trace one example. Report any modified runs separately.

## Deliver

Leave a runnable script, one command to repeat it and a short table comparing your measurements with the paper. Cite the relevant code and data. Separate observed behavior, possible explanations and what cannot be determined about the original run.

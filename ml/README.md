# Classifier and accuracy check

- `data/train.txt`: 84 messages with 385 labelled parts, for training.
- `data/test.txt`: 49 messages with 236 labelled parts that training never reads.
- Every message is **synthetic**: made up and labelled for this project with help from an AI assistant, in English and Hinglish. None is from a real client. A message is in one file only.

```
pnpm --filter ml train      # learns from train.txt and writes ml/model.json
pnpm --filter ml evaluate   # measures on test.txt and writes the numbers the /accuracy page shows
```

`rightKind` is the strictest number: a confirmed point counts only when its category fits the label as well. `confirmedPrecision` checks only that the words have the right status. `nothingFound` is the share of labelled parts that led to no point.

The classifier is logistic regression over words, word pairs and pieces of 3 and 4 letters. It only looks at words that no rule understood. `evaluate` puts it into the website and extension only when it improves Confirmed or Unclear, harms neither, and keeps Confirmed as trustworthy as before.

To measure Deep Check too, put `GROQ_API_KEY` in `.env` and run `evaluate` again. It can take up to 30 minutes, because the free plan allows only a small amount of text each minute.

## Adding real messages

Remove names, phone numbers and anything private first, and ask the client. Put a comment line above them that says `# REAL, with permission`. Never copy a test message into the training file, and never change the rules to fit one test message. Both would make the numbers meaningless.

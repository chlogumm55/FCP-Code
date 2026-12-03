# BJBL Weekend Operations Assistant

React + TypeScript + Vite version of the supplied PHP dashboard. Page 1 uses the same colors, labels, sample games, and 2:1 layout. Pages 2 and 3 are included as basic interactive previews.

## Run locally

1. Install Node.js 20.19+ or 22.12+.
2. Run `npm install` in this folder.
3. Run `npm run dev`.
4. Open the local URL shown in your terminal.

## Important prototype limitations

- Uses sample data and a fixed 92% confidence score; no live AI is connected.
- Approval, decline, undo, and manual override update in-memory state only; refreshing resets the demo.
- The manual referee list is fictional and does not automatically verify eligibility.
- Voice input, live message ingestion, persistent records, and real notifications are not implemented yet.

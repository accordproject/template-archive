[![accord project](https://img.shields.io/badge/powered%20by-accord%20project-19C6C8.svg)](https://www.accordproject.org/)

# Accord Project Template: <%= data.templateName %>

This template greets the person named in the contract. When it receives a request, its logic answers with `Hello`, the name from the contract and the text from the request.

## Files

- `text/grammar.tem.md`: the text of the contract, with variables such as `{{name}}`
- `text/sample.md`: the text drafted from the sample data
- `model/model.cto`: the data model for the contract, its requests and its responses
- `logic/logic.ts`: the contract logic
- `sample.json`: the sample contract data
- `request.json`: a sample request
- `test/logic.test.ts`: tests that draft the text and send the sample request

## Use the template

Install the tools (an LTS version of Node.js, 22 or later):

```bash
npm install
```

Draft the contract text from `sample.json`:

```bash
npm run draft
```

```
Name of the person to greet: Dan.
*Thank you!*
```

Run the tests:

```bash
npm test
```

Create an archive (`.cta`) of the template to share it:

```bash
npm run archive
```

Generate the TypeScript types that `logic/logic.ts` imports, so that your editor can check it. Run this again when you change the model:

```bash
npm run compile
```

import { readFileSync } from "node:fs";
const fields = readFileSync("docs/D1_DICTIONARY.md", "utf8")
  .split("```")[1]
  .trim()
  .split("\n")
  .slice(1);
export const model = Object.fromEntries(
  fields.map((line) => {
    const [name, ...tokens] = line.split(" | ")[0].split(" ");
    const columns = {},
      keys = [];
    let kind;
    for (let token of tokens) {
      if (/^[UI]:/.test(token)) {
        kind = token[0];
        token = token.slice(2);
      }
      if (kind) keys.push([kind, token]);
      else {
        const [col, type] = token.split(":");
        columns[col] = type;
      }
    }
    return [name, { columns, keys }];
  }),
);
if (Object.keys(model).length !== 20) throw Error("Incomplete register");

import { model } from "./model.mjs";
let graph =
  'digraph G { rankdir=LR;graph [bgcolor="white",pad=.3,nodesep=.35,ranksep=.85,fontname="DejaVu Sans",labelloc=t,label="Kulfi    /    D1   •   Section 02     |     20 business tables\\nEach dependent row carries franchise_id. Shared tenant and creator links omitted. Dashed lines indicate optional links.\\n"];node [fontname="DejaVu Sans",shape=plain];edge [color="#407f75",arrowsize=.6];';
for (const [name, { columns, keys }] of Object.entries(model)) {
  const lines = [
    "id   PK",
    ...Object.entries(columns).map(
      ([k, v]) =>
        k +
        "   " +
        (v.startsWith("@") ? "FK" : v) +
        (keys.some(([t, c]) => t === "U" && c === k) ? "   UQ" : ""),
    ),
  ];
  graph +=
    name +
    ' [label=<<table border="0" cellborder="1" color="#cbddd9" cellspacing="0" cellpadding="4"><tr><td bgcolor="#08695e"><font color="white"><b>' +
    name +
    "</b></font></td></tr>" +
    lines
      .map(
        (l) =>
          '<tr><td align="left"><font point-size="10">' +
          l +
          "</font></td></tr>",
      )
      .join("") +
    "</table>>];\n";
  for (const [col, v] of Object.entries(columns))
    if (v.startsWith("@")) {
      const parent = v.slice(1).replace("?", "");
      if (!model[parent]) throw Error(parent);
      graph +=
        parent +
        " -> " +
        name +
        " [style=" +
        (v.endsWith("?") ? "dashed" : "solid") +
        ",arrowhead=" +
        (keys.some(([t, k]) => t === "U" && k === col) ? "tee" : "crow") +
        "];\n";
    }
}
console.log(graph + "franchises -> users; }");

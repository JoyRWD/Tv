// Makes the fast copy of the TV home that goes into the app: node custom/fast-web.mjs [out folder] [languages]
//   1. leaves out the words of every language but the ones asked for (default en,en-GB)
//   2. joins the page's ~48 scripts into two files (config.js, the TV's own settings, stays on its own
//      between them) and its three stylesheets into one
//   3. minifies both
// tv-home/web is only read. Every original file is still copied: the phone's settings page asks for some of them.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as acorn from "acorn";
import { transformSync } from "esbuild";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(HERE, "../tv-home/web");
const OUT = path.resolve(process.argv[2] || path.join(HERE, "../build/fast-web"));
const KEEP = (process.argv[3] || "en,en-GB").split(",");
const WORDS = ["i18n.js", "caps-words.js", "widget-lines.js", "matter-words.js"];
const TARGET = "chrome80";

const i18n = fs.readFileSync(path.join(SRC, "i18n.js"), "utf8");
const LANGS = [...i18n.slice(0, i18n.indexOf("var S = {}")).matchAll(/\{ id: "([^"]+)"/g)].map((m) => m[1]);
if (LANGS.length < 10 || !LANGS.includes("en")) throw new Error("i18n.js changed: its list of languages was not found");
const drop = new Set(LANGS.filter((l) => !KEEP.includes(l)));

const keyOf = (p) => p.type !== "Property" ? null : p.key.type === "Identifier" && !p.computed ? p.key.name : p.key.value;

/** Cuts the dropped languages out of one words file. */
function trim(name, code) {
  const cuts = [];
  const visit = (n) => {
    if (!n || typeof n.type !== "string") return;
    // S.es = { ... };  or  S["zh-CN"] = { ... };
    if (n.type === "ExpressionStatement" && n.expression.type === "AssignmentExpression") {
      const l = n.expression.left;
      if (l.type === "MemberExpression" && l.object.name === "S" && drop.has(l.computed ? l.property.value : l.property.name)) {
        // an empty table stays: i18n.js adds a few words to every table by name
        cuts.push([n.expression.right.start, n.expression.right.end, "{}"]);
        return;
      }
    }
    // { "es": "...", "de": "...", ... }: a row whose keys are all languages
    if (n.type === "ObjectExpression" && n.properties.length >= 2 && n.properties.every((p) => LANGS.includes(keyOf(p)))) {
      cuts.push([n.start, n.end, "{" + n.properties.filter((p) => !drop.has(keyOf(p))).map((p) => code.slice(p.start, p.end)).join(",") + "}"]);
      return;
    }
    // the list the settings screen offers
    if (name === "i18n.js" && n.type === "VariableDeclarator" && n.id.name === "LANGS") {
      cuts.push([n.init.start, n.init.end, "[" + n.init.elements.filter((e) => !drop.has(e.properties.find((p) => keyOf(p) === "id").value.value)).map((e) => code.slice(e.start, e.end)).join(",") + "]"]);
      return;
    }
    for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(visit); else if (v && typeof v === "object") visit(v); }
  };
  visit(acorn.parse(code, { ecmaVersion: 2022 }));
  cuts.sort((a, b) => b[0] - a[0]);
  for (const [s, e, put] of cuts) code = code.slice(0, s) + (put || "") + code.slice(e);
  return code;
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(SRC, OUT, { recursive: true });

let html = fs.readFileSync(path.join(SRC, "index.html"), "utf8");
const tags = [...html.matchAll(/^<script src="([^"]+)"><\/script>\n/gm)].map((m) => ({ tag: m[0], file: m[1] }));
if ((html.match(/<script src=/g) || []).length !== tags.length) throw new Error("index.html changed: a script tag was not understood");
const at = tags.findIndex((t) => t.file === "config.js");
if (at < 0) throw new Error("index.html changed: no config.js");

let was = 0, now = 0;
function join(list, out) {
  const code = list.map(({ file }) => {
    let c = fs.readFileSync(path.join(SRC, file), "utf8");
    was += Buffer.byteLength(c);
    if (/document\.currentScript/.test(c)) throw new Error(file + " asks which script it is, so it cannot be joined");
    if (WORDS.includes(file)) c = trim(file, c);
    c = transformSync(c, { minify: true, target: TARGET, charset: "utf8", legalComments: "inline", loader: "js" }).code;
    // Each file keeps its own try, as separate scripts have: one that fails never stops the rest
    return "try{" + c.replace(/;?\s*$/, "") + "}catch(e){setTimeout(function(){throw e})}";
  }).join("\n") + "\n";
  now += Buffer.byteLength(code);
  fs.writeFileSync(path.join(OUT, out), code);
}
join(tags.slice(0, at), "fast-1.js");
join(tags.slice(at + 1), "fast-2.js");
tags.forEach((t, i) => { html = html.replace(t.tag, () => i === 0 ? '<script src="fast-1.js"></script>\n' : i === at ? t.tag : i === at + 1 ? '<script src="fast-2.js"></script>\n' : ""); });

const sheets = [...html.matchAll(/^<link rel="stylesheet" href="([^"]+)">\n/gm)];
const extra = path.join(HERE, "fast.css");
const css = sheets.map((m) => fs.readFileSync(path.join(SRC, m[1]), "utf8")).concat(fs.readFileSync(extra, "utf8")).join("\n");
if (/@import/.test(css)) throw new Error("a stylesheet imports another: joining would change the order");
fs.writeFileSync(path.join(OUT, "fast.css"), transformSync(css, { minify: true, target: TARGET, charset: "utf8", loader: "css", logLevel: "error" }).code);
sheets.forEach((m, i) => { html = html.replace(m[0], i === 0 ? '<link rel="stylesheet" href="fast.css">\n' : ""); });
html = html.replace(/<!--(?!\[)[\s\S]*?-->\n?/g, "");
fs.writeFileSync(path.join(OUT, "index.html"), html);
console.log("Scripts: " + tags.length + " files, " + (was / 1e6).toFixed(2) + " MB -> 3 files, " + (now / 1e6).toFixed(2) + " MB. Languages: " + KEEP.join(", "));

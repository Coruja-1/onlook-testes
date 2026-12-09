import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import ts from "typescript";

// The exporter reads the Design Source and writes the artifacts that travel
// with it: the Preset of Design Tokens and the Registry of Components. The CSS
// variables in globals.css stay the source of truth; nothing here is authored
// by hand.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cssPath = path.join(root, "src/app/globals.css");
const uiDir = path.join(root, "src/components/ui");
const outDir = path.join(root, "design");
const checkMode = process.argv.includes("--check");
const mismatches = [];

function emit(relativePath, content) {
  const target = path.join(root, relativePath);

  if (checkMode) {
    const current = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : "";
    const normalize = (text) => text.replace(/\r\n/g, "\n");
    if (normalize(current) !== normalize(content)) mismatches.push(relativePath);
    return;
  }

  fs.writeFileSync(target, content);
}

const css = fs.readFileSync(cssPath, "utf8");

const hslPattern = /^[\d.]+ [\d.]+% [\d.]+%$/;
const rgbPattern = /^\d{1,3} \d{1,3} \d{1,3}( \/ [\d.]+)?$/;

// The token namespaces that the Tailwind preset exposes. Tokens owned by a
// component class stay out: the canvas edits utilities, not class internals.
const utilityColorNames = new Set([
  "border",
  "input",
  "ring",
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "destructive",
  "destructive-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "stage",
  "stage-foreground",
  "glow-warm",
  "glow-cool",
  "gold",
]);

function blockFor(source, selector) {
  const pattern = new RegExp(`(^|\\n)\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{`);
  const match = pattern.exec(source);
  if (!match) return "";

  const start = match.index + match[0].length;
  let depth = 1;
  let index = start;

  while (index < source.length && depth > 0) {
    const character = source[index];
    if (character === "{") depth += 1;
    else if (character === "}") depth -= 1;
    index += 1;
  }

  return source.slice(start, index - 1);
}

function declarationsOf(block) {
  const withoutComments = block.replace(/\/\*[\s\S]*?\*\//g, "");
  const declarations = new Map();
  const pattern = /--([a-z0-9-]+)\s*:\s*([^;]*);/gi;
  let match;

  while ((match = pattern.exec(withoutComments))) {
    const value = match[2].replace(/\s+/g, " ").trim();
    declarations.set(match[1], value);
  }

  return declarations;
}

function classify(name, value) {
  if (hslPattern.test(value)) return { group: "color", format: "hsl" };
  if (rgbPattern.test(value)) return { group: "color", format: "rgb" };
  if (name.startsWith("radius")) return { group: "radius", format: "length" };
  if (name.startsWith("shadow")) return { group: "shadow", format: "shadow" };
  return { group: "effect", format: "other" };
}

function tailwindPathFor(name, group) {
  if (group === "color" && utilityColorNames.has(name)) {
    const parts = name.split("-");
    if (parts.length === 1) return `colors.${name}`;
    if (parts[1] === "foreground") return `colors.${parts[0]}.foreground`;
    return `colors.${parts[0]}.${parts[1]}`;
  }
  if (name === "radius") return "borderRadius.lg";
  if (name === "radius-card") return "borderRadius.card";
  if (name === "glass-blur") return "backdropBlur.glass";
  if (name === "shadow-glass") return "boxShadow.glass";
  if (name === "shadow-glass-dark") return "boxShadow.glass-dark";
  return null;
}

function exportPreset() {
  const light = declarationsOf(blockFor(css, ":root"));
  const dark = declarationsOf(blockFor(css, ".dark"));
  const names = [...light.keys()].sort();
  const skipped = [];

  const tokens = [];

  for (const name of names) {
    const lightValue = light.get(name) ?? "";
    if (!lightValue) {
      skipped.push(name);
      continue;
    }

    const value = dark.get(name) ?? lightValue;
    const { group, format } = classify(name, lightValue);

    tokens.push({
      name,
      cssVar: `--${name}`,
      group,
      format,
      light: lightValue,
      dark: value,
      tailwind: tailwindPathFor(name, group),
    });
  }

  const preset = {
    name: "onlook-testes",
    version: 1,
    source: "src/app/globals.css",
    selectors: { light: ":root", dark: ".dark" },
    skipped,
    tokens,
  };

  emit("design/preset.json", `${JSON.stringify(preset, null, 2)}\n`);

  return preset;
}

function setColor(tree, name, value) {
  const parts = name.split("-");

  if (parts.length === 1) {
    const current = tree[parts[0]];
    tree[parts[0]] =
      current && typeof current === "object"
        ? { DEFAULT: value, ...current }
        : value;
    return;
  }

  if (parts.length !== 2) return;

  const [parent, child] = parts;
  const current = tree[parent];

  if (!current || typeof current !== "object") {
    tree[parent] = current ? { DEFAULT: current } : {};
  }

  if (child === "foreground") tree[parent].foreground = value;
  else tree[parent][child] = value;
}

function exportTailwindPreset(preset) {
  const colors = {};

  for (const token of preset.tokens) {
    if (token.group !== "color") continue;
    if (!utilityColorNames.has(token.name)) continue;
    setColor(colors, token.name, `hsl(var(${token.cssVar}))`);
  }

  const theme = {
    colors,
    borderRadius: {
      card: "var(--radius-card)",
      lg: "var(--radius)",
      md: "calc(var(--radius) - 2px)",
      sm: "calc(var(--radius) - 4px)",
    },
    fontFamily: {
      sans: ["var(--font-geist-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
      mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
    },
    backdropBlur: { glass: "var(--glass-blur)" },
    boxShadow: {
      glass: "var(--shadow-glass)",
      "glass-dark": "var(--shadow-glass-dark)",
    },
  };

  const content = `// Generated by scripts/export-design.mjs from src/app/globals.css.
// The CSS variables stay the source of truth. Do not edit by hand.
module.exports = {
  theme: {
    extend: ${JSON.stringify(theme, null, 2).replace(/\n/g, "\n    ")},
  },
};
`;

  emit("design/tailwind-preset.cjs", content);
}

function normalizeNewlines(text) {
  return text ? text.replace(/\r\n/g, "\n") : text;
}

function jsDocOf(node) {
  const docs = node.jsDoc ?? [];
  const text = docs
    .map((doc) => ts.getTextOfJSDocComment(doc.comment))
    .filter(Boolean)
    .join(" ")
    .trim();
  return text ? normalizeNewlines(text) : null;
}

function evaluateLiteral(node) {
  if (!node) return undefined;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (ts.isObjectLiteralExpression(node)) {
    const object = {};
    for (const property of node.properties) {
      if (!ts.isPropertyAssignment(property)) continue;
      const key = property.name.getText();
      object[key.replace(/^["']|["']$/g, "")] = evaluateLiteral(property.initializer);
    }
    return object;
  }
  return undefined;
}

function cvaVariantsOf(call) {
  const config = call.arguments[1];
  if (!config || !ts.isObjectLiteralExpression(config)) return null;

  const variants = {};
  let defaultVariants = {};

  for (const property of config.properties) {
    if (!ts.isPropertyAssignment(property)) continue;
    const key = property.name.getText();

    if (key === "variants" && ts.isObjectLiteralExpression(property.initializer)) {
      for (const variant of property.initializer.properties) {
        if (!ts.isPropertyAssignment(variant)) continue;
        const variantName = variant.name.getText().replace(/^["']|["']$/g, "");
        const options = evaluateLiteral(variant.initializer);
        if (options && typeof options === "object") {
          variants[variantName] = Object.keys(options);
        }
      }
    }

    if (key === "defaultVariants") {
      const evaluated = evaluateLiteral(property.initializer);
      if (evaluated && typeof evaluated === "object") defaultVariants = evaluated;
    }
  }

  return { variants, defaultVariants };
}

function exportedNamesOf(sourceFile) {
  const names = new Set();

  for (const statement of sourceFile.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      if (statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) {
        names.add(statement.name.text);
      }
      continue;
    }

    if (ts.isVariableStatement(statement)) {
      const isExported = statement.modifiers?.some(
        (m) => m.kind === ts.SyntaxKind.ExportKeyword,
      );
      if (!isExported) continue;
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name)) names.add(declaration.name.text);
      }
      continue;
    }

    if (ts.isExportDeclaration(statement) && statement.exportClause) {
      if (ts.isNamedExports(statement.exportClause)) {
        for (const element of statement.exportClause.elements) {
          names.add((element.name ?? element.propertyName).text);
        }
      }
    }
  }

  return names;
}

function localTypeText(typeText, sourceFile) {
  if (!typeText) return null;
  const name = typeText.trim();
  if (!/^[A-Za-z_$][\w$]*$/.test(name)) return normalizeNewlines(typeText);

  for (const statement of sourceFile.statements) {
    if (ts.isTypeAliasDeclaration(statement) && statement.name.text === name) {
      return normalizeNewlines(statement.type.getText(sourceFile));
    }
    if (ts.isInterfaceDeclaration(statement) && statement.name.text === name) {
      const heritage = (statement.heritageClauses ?? [])
        .map((clause) => clause.getText(sourceFile))
        .join(" & ");
      return normalizeNewlines(heritage || name);
    }
  }

  return normalizeNewlines(typeText);
}

function propsOf(node, sourceFile, checker) {
  const parameter = node.parameters?.[0];
  if (!parameter) return { props: [], inherits: [], typeText: null };

  const type = checker.getTypeAtLocation(parameter);
  const typeText = normalizeNewlines(parameter.type?.getText(sourceFile) ?? null) ?? null;
  const resolved = localTypeText(typeText, sourceFile);
  const inherits = [];

  if (resolved) {
    const pattern = /(React\.ComponentProps|ComponentPropsWithoutRef)<["']([\w-]+)["']>/g;
    let match;
    while ((match = pattern.exec(resolved))) {
      inherits.push({ from: match[1], element: match[2] });
    }
  }

  const props = [];

  for (const symbol of checker.getPropertiesOfType(type)) {
    const declaration = symbol.declarations?.[0];
    if (!declaration || declaration.getSourceFile() !== sourceFile) continue;

    let propertyType = checker.typeToString(
      checker.getTypeOfSymbolAtLocation(symbol, node),
    );
    propertyType = normalizeNewlines(propertyType);
    const optional = Boolean(symbol.flags & ts.SymbolFlags.Optional);
    if (optional) propertyType = propertyType.replace(/ \| undefined$/, "");

    props.push({
      name: symbol.name,
      type: propertyType,
      optional,
      description: jsDocOf(declaration),
    });
  }

  return { props, inherits, typeText };
}

function defaultsOf(node) {
  const parameter = node.parameters?.[0];
  if (!parameter || !ts.isObjectBindingPattern(parameter.name)) return {};

  const defaults = {};
  for (const element of parameter.name.elements) {
    if (!element.initializer) continue;
    const name = element.propertyName?.getText() ?? element.name.getText();
    defaults[name] = normalizeNewlines(element.initializer.getText());
  }
  return defaults;
}

function exportRegistry() {
  const files = fs
    .readdirSync(uiDir)
    .filter((file) => file.endsWith(".tsx"))
    .sort();

  const program = ts.createProgram({
    rootNames: files.map((file) => path.join(uiDir, file)),
    options: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      jsx: ts.JsxEmit.ReactJSX,
      strict: true,
      skipLibCheck: true,
      noEmit: true,
      baseUrl: root,
      paths: { "@/*": ["src/*"] },
    },
  });

  const checker = program.getTypeChecker();
  const components = [];
  const variants = [];

  for (const file of files) {
    const sourceFile = program.getSourceFile(path.join(uiDir, file));
    if (!sourceFile) continue;

    const exported = exportedNamesOf(sourceFile);
    const isClient = /^\s*["']use client["']/.test(sourceFile.text);
    const variantConsts = new Map();

    for (const statement of sourceFile.statements) {
      if (!ts.isVariableStatement(statement)) continue;

      for (const declaration of statement.declarationList.declarations) {
        const initializer = declaration.initializer;
        if (!initializer || !ts.isCallExpression(initializer)) continue;
        if (initializer.expression.getText(sourceFile) !== "cva") continue;

        const name = declaration.name.getText(sourceFile);
        const extracted = cvaVariantsOf(initializer);
        if (!extracted) continue;

        variantConsts.set(name, extracted);
        variants.push({ name, file: `src/components/ui/${file}`, ...extracted });
      }
    }

    for (const statement of sourceFile.statements) {
      let node = null;
      let name = null;
      let kind = null;

      if (ts.isFunctionDeclaration(statement) && statement.name) {
        node = statement;
        name = statement.name.text;
        kind = "function";
      } else if (ts.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations) {
          if (!ts.isIdentifier(declaration.name)) continue;
          const initializer = declaration.initializer;
          if (!initializer) continue;

          if (
            ts.isArrowFunction(initializer) ||
            ts.isFunctionExpression(initializer)
          ) {
            node = initializer;
            name = declaration.name.text;
            kind = "function";
          } else if (
            ts.isCallExpression(initializer) &&
            ["forwardRef", "memo", "React.forwardRef", "React.memo"].includes(
              initializer.expression.getText(sourceFile),
            )
          ) {
            const inner = initializer.arguments[0];
            if (inner && (ts.isArrowFunction(inner) || ts.isFunctionExpression(inner))) {
              node = inner;
              name = declaration.name.text;
              kind = "forwardRef";
            }
          }
        }
      }

      if (!node || !name || !exported.has(name)) continue;

      const { props, inherits, typeText } = propsOf(node, sourceFile, checker);
      const variantsFrom = [];
      let defaultVariants = {};

      if (typeText) {
        const pattern = /VariantProps<typeof (\w+)>/g;
        let match;
        while ((match = pattern.exec(typeText))) {
          const variantName = match[1];
          variantsFrom.push(variantName);
          const found = variantConsts.get(variantName);
          if (found) defaultVariants = found.defaultVariants;
        }
      }

      components.push({
        name,
        file: `src/components/ui/${file}`,
        kind,
        client: isClient,
        description: jsDocOf(statement),
        typeText,
        inherits,
        props,
        defaults: defaultsOf(node),
        variantsFrom,
      });

      if (Object.keys(defaultVariants).length > 0) {
        components[components.length - 1].defaultVariants = defaultVariants;
      }
    }
  }

  components.sort((a, b) => a.name.localeCompare(b.name));

  const registry = {
    name: "onlook-testes",
    version: 1,
    source: "src/components/ui",
    components,
    variants,
  };

  emit("design/registry.json", `${JSON.stringify(registry, null, 2)}\n`);

  return registry;
}

if (!checkMode) fs.mkdirSync(outDir, { recursive: true });

const preset = exportPreset();
exportTailwindPreset(preset);
const registry = exportRegistry();

if (checkMode) {
  if (mismatches.length > 0) {
    console.error(`design artifacts out of date: ${mismatches.join(", ")}`);
    process.exit(1);
  }

  console.log("design artifacts up to date");
} else {
  const utilityTokens = preset.tokens.filter((token) => token.tailwind).length;
  console.log(
    `preset: ${preset.tokens.length} tokens (${utilityTokens} in Tailwind), ${preset.skipped.length} skipped`,
  );
  console.log(
    `registry: ${registry.components.length} components, ${registry.variants.length} variant sets`,
  );
}

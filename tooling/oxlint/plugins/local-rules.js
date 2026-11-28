const ALLOWED_COMMENTS = [
  /^\s*(oxfmt|prettier)-ignore\b/,
  /^\s*(oxlint|eslint)-(disable|enable)/,
  /^\s*@(vitest|jest)-environment\s/,
  /^\s*(@vite-ignore|webpackIgnore:)/,
  /^\/\s*<reference\s/,
  /https?:\/\/\S+/,
  /\b(copyright|license|SPDX-License-Identifier)\b/i,
];

const FRAMEWORK_FUNCTION_NAMES = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
  "generateMetadata",
  "generateViewport",
  "middleware",
  "proxy",
  "onRequestError",
];

function isDocOnExport({ comment, sourceCode }) {
  if (comment.type !== "Block" || !comment.value.startsWith("*")) return false;
  const next = sourceCode.getTokenAfter(comment, { includeComments: false });
  return next?.value === "export";
}

const noComments = {
  meta: {
    type: "suggestion",
    messages: {
      banned:
        "Delete this comment and let the code say it. Allowed: a license header, oxfmt-ignore, oxlint-disable, /** */ on an export, or a link to the issue, RFC or vendor doc that forces the behaviour.",
    },
  },
  create(context) {
    const sourceCode = context.sourceCode;
    return {
      Program() {
        for (const comment of sourceCode.getAllComments()) {
          if (comment.type === "Shebang") continue;
          if (isDocOnExport({ comment, sourceCode })) continue;
          if (ALLOWED_COMMENTS.some((pattern) => pattern.test(comment.value)))
            continue;
          context.report({ loc: comment.loc, messageId: "banned" });
        }
      },
    };
  },
};

const objectArguments = {
  meta: {
    type: "suggestion",
    schema: [
      {
        type: "object",
        properties: { allow: { type: "array", items: { type: "string" } } },
        additionalProperties: false,
      },
    ],
    messages: {
      positional: "Take one object argument instead of positional params.",
    },
  },
  create(context) {
    const allowed = new Set([
      ...FRAMEWORK_FUNCTION_NAMES,
      ...(context.options[0]?.allow ?? []),
    ]);
    const isAllowed = (id) => id?.type === "Identifier" && allowed.has(id.name);
    return {
      FunctionDeclaration(node) {
        if (node.params.length > 1 && !isAllowed(node.id)) {
          context.report({ node, messageId: "positional" });
        }
      },
      ArrowFunctionExpression(node) {
        const parent = node.parent;
        if (node.params.length < 2 || parent?.type !== "VariableDeclarator")
          return;
        if (parent.init !== node || isAllowed(parent.id)) return;
        context.report({ node, messageId: "positional" });
      },
    };
  },
};

const plugin = {
  meta: { name: "local" },
  rules: { "no-comments": noComments, "object-arguments": objectArguments },
};

export default plugin;

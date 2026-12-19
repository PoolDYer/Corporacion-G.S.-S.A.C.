/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular-dependencies",
      comment: "Prohibido crear dependencias circulares entre módulos o capas.",
      severity: "error",
      from: { path: "^src" },
      to: { circular: true },
    },
    {
      name: "shared-kernel-is-pure",
      comment: "shared-kernel no puede depender de módulos, app, composition ni librerías de I/O.",
      severity: "error",
      from: { path: "^src/shared-kernel" },
      to: {
        path: "^src/(modules|app|composition|infrastructure)|^node:(fs|http|https|net|dns)|^(next|pg|react|zod)",
      },
    },
    {
      name: "domain-is-pure",
      comment: "La capa domain/ de cada módulo tiene cero dependencias externas y no importa application, infrastructure ni interface.",
      severity: "error",
      from: { path: "^src/modules/([^/]+)/domain" },
      to: {
        path: "^src/modules/[^/]+/(application|infrastructure|interface)|^src/(app|composition|infrastructure)|^node:(fs|http|https|net|dns)|^(next|pg|react|zod)",
      },
    },
    {
      name: "application-no-infra-or-interface",
      comment: "La capa application/ no puede depender de infrastructure/, interface/ ni del framework Next.js.",
      severity: "error",
      from: { path: "^src/modules/([^/]+)/application" },
      to: {
        path: "^src/modules/[^/]+/(infrastructure|interface)|^src/(app|composition|infrastructure)|^(next|pg|react)",
      },
    },
    {
      name: "no-cross-module-internals",
      comment: "Ningún módulo puede importar archivos internos de otro módulo; solo se permite public-api.ts.",
      severity: "error",
      from: { path: "^src/modules/([^/]+)/" },
      to: {
        path: "^src/modules/(?!$1/)[^/]+/(domain|application|infrastructure|interface)/",
      },
    },
    {
      name: "no-platform-admin-finance",
      comment: "Seguridad estructural: platform-admin nunca puede importar módulos financieros de socios.",
      severity: "error",
      from: { path: "^src/modules/platform-admin" },
      to: {
        path: "^src/modules/(commerce-common|generic-business|budgets-analytics)",
      },
    },
  ],
  options: {
    doNotFollow: {
      path: "node_modules",
    },
    tsPreCompilationDeps: true,
    tsConfig: {
      fileName: "tsconfig.json",
    },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default"],
    },
  },
};

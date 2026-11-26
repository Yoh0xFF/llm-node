/** @type {import("prettier").Config} */
export default {
  tabWidth: 2,
  useTabs: false,
  semi: true,
  trailingComma: 'es5',
  singleQuote: true,
  jsxSingleQuote: true,
  jsxBracketSameLine: false,
  bracketSpacing: true,
  plugins: ['prettier-plugin-organize-imports', 'prettier-plugin-packagejson'],
};

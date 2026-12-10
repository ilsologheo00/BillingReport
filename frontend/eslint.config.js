// The gate of the React frontend: the pack, then React's rules (overlays/typescript/react.md).
// eslint.e2e.js (Playwright) joins when the project has end-to-end tests.
import { defineConfig } from "eslint/config";
import hooks from "eslint-plugin-react-hooks";
import pack from "./eslint.pack.js";
import react from "@eslint-react/eslint-plugin";

export default defineConfig(
  pack,
  {
    files: ["src/**/*.{ts,tsx}"],
    // The plugins, with no rule of theirs turned on.
    plugins: { ...react.configs.all.plugins, "react-hooks": hooks },
    rules: {
      // Disallows missing 'key' on items in list rendering.
      "@eslint-react/no-missing-key": "error",
      // Prevents duplicate 'key' props on sibling elements when rendering lists.
      "@eslint-react/no-duplicate-key": "error",
      // Disallows direct mutation of 'this.state'.
      "@eslint-react/no-direct-mutation-state": "error",
      // Disallows accessing 'this.state' inside 'setState' calls.
      "@eslint-react/no-access-state-in-setstate": "error",
      // Disallows declaring lazy components that wrap dynamic imports inside other components or hooks.
      "@eslint-react/no-nested-lazy-component-declarations": "error",
      // Prevents comment strings from being accidentally inserted into a JSX element's text nodes.
      "@eslint-react/jsx-no-comment-textnodes": "error",
      // Catches `$` before `{expr}` in JSX — typically from template literal `${expr}` being copy-pasted into JSX without removing the `$`. The `$` "leaks" into the rendered output.
      "@eslint-react/jsx-no-leaked-dollar": "error",
      // Catches `;` at the start of JSX text nodes — typically from accidentally placing a statement-ending `;` inside JSX. The `;` "leaks" into the rendered output.
      "@eslint-react/jsx-no-leaked-semicolon": "error",
      // Disallows passing 'children' as a prop when children are also passed as nested content.
      "@eslint-react/jsx-no-children-prop-with-children": "error",
      // Disallows DOM elements from using 'dangerouslySetInnerHTML'.
      "@eslint-react/dom-no-dangerously-set-innerhtml": "error",
      // Disallows DOM elements from using 'dangerouslySetInnerHTML' and 'children' at the same time.
      "@eslint-react/dom-no-dangerously-set-innerhtml-with-children": "error",
      // Disallows 'javascript:' URLs as attribute values.
      "@eslint-react/dom-no-script-url": "error",
      // Disallows 'target="_blank"' without 'rel="noreferrer"'.
      "@eslint-react/dom-no-unsafe-target-blank": "error",
      // Enforces that the 'sandbox' attribute for 'iframe' elements is not set to unsafe combinations.
      "@eslint-react/dom-no-unsafe-iframe-sandbox": "error",
      // Disallows 'children' in void DOM elements.
      "@eslint-react/dom-no-void-elements-with-children": "error",
      // Disallows unknown 'DOM' properties.
      "@eslint-react/dom-no-unknown-property": "error",
      // Disallows the use of string style prop in JSX. Use an object instead.
      "@eslint-react/dom-no-string-style-prop": "error",
      // Enforces that every 'addEventListener' in a component or custom hook has a corresponding 'removeEventListener'.
      "@eslint-react/web-api-no-leaked-event-listener": "error",
      // Enforces that every 'setInterval' in a component or custom hook has a corresponding 'clearInterval'.
      "@eslint-react/web-api-no-leaked-interval": "error",
      // Enforces that every 'setTimeout' in a component or custom hook has a corresponding 'clearTimeout'.
      "@eslint-react/web-api-no-leaked-timeout": "error",
      // Enforces that every 'ResizeObserver' created in a component or custom hook has a corresponding 'ResizeObserver.disconnect()'.
      "@eslint-react/web-api-no-leaked-resize-observer": "error",
      // Enforces that every 'IntersectionObserver' created in a component or custom hook has a corresponding 'IntersectionObserver.disconnect()'.
      "@eslint-react/web-api-no-leaked-intersection-observer": "error",
      // Enforces that every 'fetch' in a component or custom hook has a corresponding 'AbortController' abort in the cleanup function.
      "@eslint-react/web-api-no-leaked-fetch": "error",
      // Enforces the Rules of Hooks.
      "react-hooks/rules-of-hooks": "error",
      // Verifies the list of dependencies for Hooks like useEffect and similar.
      "react-hooks/exhaustive-deps": "error",
      // Validates that [components/hooks are pure](https://react.dev/reference/rules/components-and-hooks-must-be-pure) by checking that they do not call known-impure functions.
      "react-hooks/purity": "error",
      // Validates against mutating props, state, and other values that [are immutable](https://react.dev/reference/rules/components-and-hooks-must-be-pure#props-and-state-are-immutable).
      "react-hooks/immutability": "error",
      // Validates correct usage of refs, not reading/writing during render.
      "react-hooks/refs": "error",
      // Validates against assignment/mutation of globals during render, part of ensuring that [side effects must render outside of render](https://react.dev/reference/rules/components-and-hooks-must-be-pure#side-effects-must-run-outside-of-render).
      "react-hooks/globals": "error",
      // Validates against setting state during render, which can trigger additional renders and potential infinite render loops.
      "react-hooks/set-state-in-render": "error",
      // Validates that components are static, not recreated every render. Components that are recreated dynamically can reset state and trigger excessive re-rendering.
      "react-hooks/static-components": "error",
      // Validates usage of the useMemo() hook against common mistakes.
      "react-hooks/use-memo": "error",
      // Validates that useMemos always return a value and that the result of the useMemo is used by the component/hook.
      "react-hooks/void-use-memo": "error",
      // Validates usage of error boundaries instead of try/catch for errors in child components.
      "react-hooks/error-boundaries": "error",
    },
  },
);

import { registerHooks } from "node:module";
registerHooks({
  resolve: (name, ctx, next) => next(/^\.\.?\/[^.]*$/.test(name) ? name + ".ts" : name, ctx),
});

const { defineConfig } = require('@vue/cli-service');

module.exports = defineConfig({
  transpileDependencies: false,
  lintOnSave: false,
  devServer: { port: 8080 },
});

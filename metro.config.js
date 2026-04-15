const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;
const serverRoot = path.resolve(projectRoot, "server");

const escapeForRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const escapedServerRoot = escapeForRegex(serverRoot);
const serverRootPattern = new RegExp(
  `^${escapedServerRoot}(?:/|\\\\).*`,
);

const config = getDefaultConfig(projectRoot);
config.resolver.blockList = [serverRootPattern];

module.exports = config;

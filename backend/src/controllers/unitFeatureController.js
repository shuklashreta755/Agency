const staticData = require('./staticDataController');

// Old /api/unit-features paths — same data as Static Data / unit_feature.
async function list(req, res) {
  req.query.category = 'unit-feature';
  return staticData.list(req, res);
}

async function create(req, res) {
  req.body.category = 'unit-feature';
  req.body.value = req.body.value || req.body.name;
  return staticData.create(req, res);
}

module.exports = {
  list,
  create,
  remove: staticData.remove,
  rememberFeatures: staticData.rememberFeatures,
};

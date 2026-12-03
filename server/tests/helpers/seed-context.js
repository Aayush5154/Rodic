const { Package, LayerConfiguration, User } = require('../../src/models');

async function getSeedContext() {
  const roadPackage = await Package.findOne({ code: 'PKG-1' });
  const layers = await LayerConfiguration.find({ packageId: roadPackage._id });
  const layerByName = Object.fromEntries(layers.map((layer) => [layer.name, layer]));
  const users = await User.find({}).select('name email role');
  const userByRole = Object.fromEntries(users.map((user) => [user.role, user]));

  return { roadPackage, layers, layerByName, users, userByRole };
}

module.exports = { getSeedContext };

const guides = require('../data/guides.json');
module.exports = (req, res) => res.status(200).json(guides);

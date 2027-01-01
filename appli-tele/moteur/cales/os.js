'use strict';
const pont = require('../pont');
module.exports = { networkInterfaces: () => pont.reseau, hostname: () => 'GUZ sur la télé', tmpdir: () => '/tmp', platform: () => 'android', EOL: '\n' };

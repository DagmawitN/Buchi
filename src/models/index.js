const sequelize = require('../config/database');
const Pet = require('./Pet');
const Customer = require('./Customer');
const Adoption = require('./Adoption');

// Define associations
Pet.hasMany(Adoption, { foreignKey: 'pet_id' });
Adoption.belongsTo(Pet, { foreignKey: 'pet_id' });

Customer.hasMany(Adoption, { foreignKey: 'customer_id' });
Adoption.belongsTo(Customer, { foreignKey: 'customer_id' });

const db = {
  sequelize,
  Sequelize: require('sequelize'),
  Pet,
  Customer,
  Adoption,
};

module.exports = db;
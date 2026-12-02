const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const StaticData = sequelize.define('StaticData', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  brokerId: { type: DataTypes.UUID, allowNull: false, field: 'broker_id' },
  category: { type: DataTypes.STRING(60), allowNull: false },
  key: { type: DataTypes.STRING(100), allowNull: false },
  value: { type: DataTypes.STRING(120), allowNull: false },
  sortOrder: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: 'sort_order' },
  isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'is_active' },
}, {
  tableName: 'static_data',
  indexes: [
    { unique: true, fields: ['broker_id', 'category', 'key'] },
  ],
});

module.exports = StaticData;

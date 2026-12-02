const { Op } = require('sequelize');
const { StaticData, CustomUnitFeature, Unit, sequelize } = require('../models');
const { UNIT_TYPES, UNIT_FEATURES } = require('../constants/unitEnums');

const CATEGORIES = {
  'unit-type': { label: 'Unit Type', defaults: UNIT_TYPES },
  'unit-feature': { label: 'Unit Feature', defaults: UNIT_FEATURES },
};

function cleanValue(raw) {
  return String(raw || '').replace(/\s+/g, ' ').trim();
}

function toKey(value) {
  return cleanValue(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function validateValue(value) {
  if (!value) return 'A value is required.';
  if (value.length < 2) return 'Value must be at least 2 characters.';
  if (value.length > 80) return 'Value must be 80 characters or less.';
  if (!/^[\p{L}\p{N}][\p{L}\p{N}\s&/'.,+-]*$/u.test(value)) {
    return 'Use letters, numbers, and simple punctuation only.';
  }
  return null;
}

function isDefaultValue(category, value) {
  const spec = CATEGORIES[category];
  if (!spec) return false;
  return spec.defaults.some((d) => d.toLowerCase() === String(value).toLowerCase());
}

function serialize(row) {
  return {
    id: row.id,
    category: row.category,
    key: row.key,
    value: row.value,
    isDefault: isDefaultValue(row.category, row.value),
  };
}

async function copyLegacyCustomFeatures(brokerId) {
  try {
    const rows = await CustomUnitFeature.findAll({ where: { brokerId } });
    for (const row of rows) {
      await StaticData.findOrCreate({
        where: { brokerId, category: 'unit-feature', key: toKey(row.name) },
        defaults: { value: row.name, sortOrder: 0, isActive: true },
      });
    }
  } catch {
  }
}

async function ensureDefaults(brokerId, category) {
  const spec = CATEGORIES[category];
  if (!spec) return 'Unknown category.';

  const count = await StaticData.count({ where: { brokerId, category } });
  if (count === 0) {
    try {
      await StaticData.bulkCreate(
        spec.defaults.map((value, i) => ({
          brokerId, category, key: toKey(value), value, sortOrder: i, isActive: true,
        })),
        { ignoreDuplicates: true },
      );
    } catch (err) {
      if (err.name !== 'SequelizeUniqueConstraintError') throw err;
    }
  }
  if (category === 'unit-feature') await copyLegacyCustomFeatures(brokerId);
  return null;
}

function sameNameWhere(raw) {
  const value = cleanValue(raw);
  return {
    [Op.or]: [
      { key: toKey(value) },
      sequelize.where(sequelize.fn('lower', sequelize.col('value')), value.toLowerCase()),
    ],
  };
}

function alreadyExistsMessage(value) {
  return `"${value}" already exists.`;
}

async function findValue(brokerId, category, raw) {
  await ensureDefaults(brokerId, category);
  const value = cleanValue(raw);
  if (!value) return null;
  return StaticData.findOne({
    where: { brokerId, category, isActive: true, ...sameNameWhere(value) },
  });
}

async function resolveOrCreate(brokerId, category, raw) {
  const value = cleanValue(raw);
  const invalid = validateValue(value);
  if (invalid) return { error: invalid };
  if (!CATEGORIES[category]) return { error: 'Unknown category.' };

  const key = toKey(value);
  const existing = await findValue(brokerId, category, value);
  if (existing) return { row: existing, created: false };

  try {
    const maxOrder = await StaticData.max('sortOrder', { where: { brokerId, category } });
    const row = await StaticData.create({
      brokerId, category, key, value, sortOrder: (maxOrder || 0) + 1, isActive: true,
    });
    return { row, created: true };
  } catch (err) {
    if (err.name !== 'SequelizeUniqueConstraintError') throw err;
    const again = await findValue(brokerId, category, value);
    if (again) return { row: again, created: false };
    throw err;
  }
}

async function rememberFeatures(rawList, brokerId) {
  const list = Array.isArray(rawList) ? rawList : (rawList ? [rawList] : []);
  const features = [];
  const seen = new Set();
  for (const raw of list) {
    if (!cleanValue(raw)) continue;
    const resolved = await resolveOrCreate(brokerId, 'unit-feature', raw);
    if (resolved.error) return { error: resolved.error };
    const name = resolved.row.value;
    const k = name.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    features.push(name);
  }
  return { features };
}

const listOrder = [['sortOrder', 'ASC'], ['value', 'ASC']];

async function loadCategory(brokerId, category) {
  const err = await ensureDefaults(brokerId, category);
  if (err) return { error: err };
  const rows = await StaticData.findAll({
    where: { brokerId, category, isActive: true },
    order: listOrder,
  });
  return { rows };
}

async function list(req, res) {
  const category = req.query.category;
  if (category) {
    const loaded = await loadCategory(req.brokerId, category);
    if (loaded.error) return res.status(400).json({ message: loaded.error });
    return res.json({ data: loaded.rows.map(serialize) });
  }

  const data = {};
  for (const cat of Object.keys(CATEGORIES)) {
    const loaded = await loadCategory(req.brokerId, cat);
    data[cat] = loaded.rows.map(serialize);
  }
  res.json({ data });
}

async function create(req, res) {
  const category = req.body.category;
  if (!CATEGORIES[category]) return res.status(400).json({ message: 'Unknown category.' });

  const resolved = await resolveOrCreate(req.brokerId, category, req.body.value);
  if (resolved.error) return res.status(400).json({ message: resolved.error });
  if (!resolved.created) return res.status(409).json({ message: alreadyExistsMessage(resolved.row.value) });
  res.status(201).json({ data: serialize(resolved.row) });
}

async function update(req, res) {
  const row = await StaticData.findOne({ where: { id: req.params.id, brokerId: req.brokerId } });
  if (!row) return res.status(404).json({ message: 'Value not found.' });

  const value = cleanValue(req.body.value);
  const invalid = validateValue(value);
  if (invalid) return res.status(400).json({ message: invalid });

  const key = toKey(value);
  const clash = await StaticData.findOne({
    where: {
      brokerId: req.brokerId,
      category: row.category,
      id: { [Op.ne]: row.id },
      ...sameNameWhere(value),
    },
  });
  if (clash) return res.status(409).json({ message: alreadyExistsMessage(clash.value) });

  const previous = row.value;
  await row.update({ value, key });

  if (previous !== value) {
    if (row.category === 'unit-type') {
      await Unit.update(
        { unitType: value },
        { where: { brokerId: req.brokerId, unitType: previous } },
      );
    } else if (row.category === 'unit-feature') {
      await sequelize.query(
        'UPDATE units SET features = array_replace(features, :previous, :value) WHERE broker_id = :brokerId',
        { replacements: { previous, value, brokerId: req.brokerId } },
      );
    }
  }

  res.json({ data: serialize(row) });
}

async function remove(req, res) {
  const row = await StaticData.findOne({ where: { id: req.params.id, brokerId: req.brokerId } });
  if (!row) return res.status(404).json({ message: 'Value not found.' });

  if (row.category === 'unit-type') {
    const used = await Unit.count({ where: { brokerId: req.brokerId, unitType: row.value } });
    if (used) {
      return res.status(400).json({
        message: `"${row.value}" is used by ${used} unit${used === 1 ? '' : 's'}. Change those first.`,
      });
    }
  }

  await row.destroy();
  res.json({ message: 'Value removed.' });
}

module.exports = {
  CATEGORIES, list, create, update, remove, findValue, rememberFeatures, ensureDefaults,
};

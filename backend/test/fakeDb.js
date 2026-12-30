// In-memory stand-in for MongoDB so tests run without a database server.
// Real routes, controllers and Mongoose models are used on top of it.
const mongoose = require("mongoose");
const { Query, aggregate } = require("mingo");

const store = new Map();
const rows = (name) => store.get(name) ?? store.set(name, []).get(name);

const key = (v) => (v instanceof mongoose.Types.ObjectId ? v.toString() : v);
// mingo compares ObjectIds and Dates more reliably as primitives
function plain(v) {
  if (v instanceof mongoose.Types.ObjectId) return v.toString();
  if (v instanceof Date) return v.getTime();
  if (v instanceof RegExp) return v;
  if (Array.isArray(v)) return v.map(plain);
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
  }
  return v;
}
const match = (name, filter = {}) => {
  const q = new Query(plain(filter));
  return rows(name).filter((d) => q.test(plain(d)));
};
const sortRows = (list, sort) => {
  if (!sort) return list;
  const entries = sort instanceof Map ? [...sort] : Object.entries(sort);
  return [...list].sort((a, b) => {
    for (const [f, dir] of entries) {
      const x = key(a[f]), y = key(b[f]);
      if (x !== y) return (x > y ? 1 : -1) * dir;
    }
    return 0;
  });
};
const copy = (d) => d && { ...d };
const project = (d, projection) => {
  if (!d || !projection) return copy(d);
  const fields = Object.entries(projection);
  if (!fields.length) return copy(d);
  if (fields.every(([, v]) => !v)) {
    const out = { ...d };
    for (const [f] of fields) delete out[f];
    return out;
  }
  const out = { _id: d._id };
  for (const [f, v] of fields) {
    const top = f.split(".")[0];
    if (v && top in d) out[top] = d[top];
  }
  return out;
};
const apply = (doc, update) => {
  Object.assign(doc, update.$set ?? {});
  for (const f of Object.keys(update.$unset ?? {})) delete doc[f];
};

function install() {
  for (const Model of Object.values(mongoose.models)) {
    const name = Model.modelName;
    const c = Model.collection;
    c.findOne = async (f, o = {}) => project(match(name, f)[0], o.projection) ?? null;
    c.find = (f, o = {}) => {
      let list = sortRows(match(name, f), o.sort);
      list = list.slice(o.skip ?? 0, o.limit ? (o.skip ?? 0) + o.limit : undefined);
      const result = list.map((d) => project(d, o.projection));
      return { toArray: async () => result };
    };
    c.countDocuments = async (f) => match(name, f).length;
    c.insertOne = async (d) => {
      rows(name).push({ ...d });
      return { acknowledged: true, insertedId: d._id };
    };
    c.updateOne = async (f, u) => {
      const d = match(name, f)[0];
      if (d) apply(d, u);
      return { matchedCount: d ? 1 : 0, modifiedCount: d ? 1 : 0, acknowledged: true };
    };
    c.findOneAndUpdate = async (f, u, o = {}) => {
      let d = match(name, f)[0];
      if (!d && o.upsert) {
        d = { _id: new mongoose.Types.ObjectId(), ...u.$setOnInsert };
        rows(name).push(d);
      }
      if (!d) return null;
      const before = { ...d };
      apply(d, u);
      return copy(o.returnDocument === "after" || o.new ? d : before);
    };
    c.findOneAndDelete = async (f) => {
      const d = match(name, f)[0];
      if (d) rows(name).splice(rows(name).indexOf(d), 1);
      return d ?? null;
    };
    c.aggregate = (pipeline) => {
      const result = aggregate(rows(name).map(plain), pipeline);
      return { toArray: async () => result };
    };
  }
}

module.exports = { install, rows, reset: () => store.clear() };

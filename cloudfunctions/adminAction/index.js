const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

// ⚠️ 替换为你真实的管理员 openid（支持多个）
const ADMIN_LIST = ['oe51R104MzDFx4Hmd-7VRQRDg1eo'];

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();

  if (!ADMIN_LIST.includes(OPENID)) {
    return { success: false, error: '无管理员权限', openid: OPENID };
  }

  const { action, collection, docId, data, where, orderBy, skip, limit } = event;

  try {
    switch (action) {
      case 'checkAdmin':
        return { success: true, isAdmin: true };

      case 'add': {
        const addData = { ...data, createTime: db.serverDate() };
        const addRes = await db.collection(collection).add({ data: addData });
        return { success: true, _id: addRes._id };
      }

      case 'update': {
        await db.collection(collection).doc(docId).update({ data });
        return { success: true };
      }

      case 'delete': {
        await db.collection(collection).doc(docId).remove();
        return { success: true };
      }

      case 'list': {
        let query = db.collection(collection);
        if (where) query = query.where(where);
        if (orderBy) query = query.orderBy(orderBy.field, orderBy.order);
        if (skip) query = query.skip(skip);
        query = query.limit(limit || 100);
        const listRes = await query.get();
        return { success: true, data: listRes.data };
      }

      case 'count': {
        let countQuery = db.collection(collection);
        if (where) countQuery = countQuery.where(where);
        const countRes = await countQuery.count();
        return { success: true, total: countRes.total };
      }

      default:
        return { success: false, error: '未知操作类型' };
    }
  } catch (e) {
    console.error('[adminAction error]', e);
    return { success: false, error: e.message || JSON.stringify(e) };
  }
};
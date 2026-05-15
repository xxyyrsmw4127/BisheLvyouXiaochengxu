const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext();
  try {
    const userRes = await db.collection('users').where({ _openid: OPENID }).get();
    
    if (userRes.data.length > 0) {
      // 老用户：更新最后登录时间
      const user = userRes.data[0];
      await db.collection('users').doc(user._id).update({
        data: { lastLogin: db.serverDate() }
      });
      return { success: true, data: user };
    } else {
      // 新用户：初始化记录
      const newData = {
        _openid: OPENID,
        nickName: '微信用户',
        avatarUrl: '',
        registerDate: db.serverDate(),
        lastLogin: db.serverDate()
      };
      const addRes = await db.collection('users').add({ data: newData });
      return { success: true, data: { _id: addRes._id, ...newData } };
    }
  } catch (e) {
    return { success: false, error: e };
  }
};

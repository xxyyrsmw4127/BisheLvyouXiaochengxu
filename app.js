// app.js
App({
  globalData: {
    userInfo: null
  },
  
  onLaunch() {
    // 初始化云开发
    wx.cloud.init({
      env: 'cloud1-8gg201lj85f3aca8', // 替换为你的云环境ID
      traceUser: true
    });
    
    // 检查登录状态
    this.checkLogin();
  },
  
  // 检查登录状态
  checkLogin() {
    try {
      const userInfo = wx.getStorageSync('userInfo');
      if (userInfo) {
        this.globalData.userInfo = userInfo;
      }
    } catch (e) {
      console.error('读取用户信息失败:', e);
    }
  },
  
  // 全局登录方法
  login(callback) {
    const that = this;
    
    // 检查是否已授权
    wx.getSetting({
      success(res) {
        if (res.authSetting['scope.userInfo']) {
          // 已授权，直接获取用户信息
          wx.getUserInfo({
            success(userRes) {
              // 调用云函数登录
              wx.cloud.callFunction({
                name: 'login',
                data: { userInfo: userRes.userInfo }
              }).then(cloudRes => {
                if (cloudRes.result.success) {
                  that.globalData.userInfo = cloudRes.result.data;
                  wx.setStorageSync('userInfo', cloudRes.result.data);
                  callback && callback(true, cloudRes.result.data);
                }
              });
            }
          });
        } else {
          // 未授权，需要跳转到授权页面
          callback && callback(false);
        }
      }
    });
  }
});
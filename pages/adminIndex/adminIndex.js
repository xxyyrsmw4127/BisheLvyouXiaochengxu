Page({
  data: {
    isAdmin: false
  },

  onLoad() {
    this.checkAdminAuth();
  },

  checkAdminAuth() {
    wx.showLoading({ title: '权限校验中' });
    wx.cloud.callFunction({
      name: 'adminAction',
      data: { action: 'checkAdmin' }
    }).then(res => {
      wx.hideLoading();
      if (res.result && res.result.success) {
        this.setData({ isAdmin: true });
      } else {
        // 如果鉴权失败，把当前 openid 打印出来方便你第一次配置
        console.warn('当前用户 openid:', res.result && res.result.openid);
        wx.showModal({
          title: '无权限',
          content: '您不是系统管理员，无法访问此页面',
          showCancel: false,
          success: () => wx.navigateBack()
        });
      }
    }).catch(err => {
      wx.hideLoading();
      console.error('鉴权失败', err);
      wx.showToast({ title: '校验失败', icon: 'error' });
      setTimeout(() => wx.navigateBack(), 1500);
    });
  },

  navToNotice() {
    wx.navigateTo({ url: '/pages/adminNotice/adminNotice' });
  },

  navToAttraction() {
    wx.navigateTo({ url: '/pages/adminAttraction/adminAttraction' });
  },

  navToComment() {
    wx.navigateTo({ url: '/pages/adminComments/adminComments' });
  },

  navToSetting() {
    wx.showToast({ title: '模块开发中', icon: 'none' });
  }
});
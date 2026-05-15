const db = wx.cloud.database();
// 使用微信默认灰色头像链接，防止本地没有图片
const defaultAvatarUrl = 'https://mmbiz.qpic.cn/mmbiz/icTdbqWNOwNRna42FI242Lcia07jQodd2FJGIYQfG0LAJGFxM4FbnQP6yfMxBgJ0F3YRqJCJ1aPAK2dQagdusBZg/0';

Page({
  data: {
    userInfo: null,
    isLogin: false,
    showPrivacy: false,
    defaultAvatarUrl: defaultAvatarUrl
  },

  onShow() {
    const cachedUser = wx.getStorageSync('userInfo');
    if (cachedUser) {
      this.setData({ userInfo: cachedUser, isLogin: true });
    }
  },

  // A. 登录入口：【修复核心报错】
  handleLogin() {
    // 封装一个 Promise 来安全调用 getPrivacySetting
    const checkPrivacy = () => {
      return new Promise((resolve) => {
        // 兼容性判断
        if (!wx.getPrivacySetting) {
          resolve({ needAuthorization: false });
          return;
        }
        
        wx.getPrivacySetting({
          success: (res) => resolve(res),
          fail: () => resolve({ needAuthorization: false }) // 失败视为无需授权，避免卡死
        });
      });
    };

    // 执行检查
    checkPrivacy().then(res => {
      console.log("隐私检查结果：", res);
      if (res.needAuthorization) {
        this.setData({ showPrivacy: true }); // 需要授权，弹窗
      } else {
        this.executeLogin(); // 不需要，直接登录
      }
    });
  },

  // B. 真正的登录动作
  async executeLogin() {
    wx.showLoading({ title: '登录中...', mask: true });
    try {
      const res = await wx.cloud.callFunction({ name: 'login' });
      
      if (res.result && res.result.success) {
        const userData = res.result.data;
        // 如果数据库里没头像，用默认的
        if (!userData.avatarUrl) {
           userData.avatarUrl = this.data.defaultAvatarUrl;
        }
        
        wx.setStorageSync('userInfo', userData);
        this.setData({ userInfo: userData, isLogin: true });
        wx.showToast({ title: '登录成功', icon: 'success' });
      } else {
        throw new Error(res.result.error || '登录异常');
      }
    } catch (err) {
      console.error(err);
      wx.showToast({ title: '登录失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  // C. 隐私协议：点击同意
  handleAgreePrivacy() {
    this.setData({ showPrivacy: false });
    this.executeLogin();
  },

  // D. 隐私协议：点击取消
  hidePrivacy() {
    this.setData({ showPrivacy: false });
    wx.showToast({ title: '需同意隐私协议才能登录', icon: 'none' });
  },

  // E. 修改头像
  async onChooseAvatar(e) {
    const { avatarUrl } = e.detail;
    if (!this.data.isLogin) return;

    wx.showLoading({ title: '上传中...' });
    try {
      const cloudPath = `avatars/${this.data.userInfo._openid}-${Date.now()}.png`;
      const upload = await wx.cloud.uploadFile({ cloudPath, filePath: avatarUrl });
      
      await db.collection('users').doc(this.data.userInfo._id).update({
        data: { avatarUrl: upload.fileID }
      });

      const newUser = { ...this.data.userInfo, avatarUrl: upload.fileID };
      this.setData({ userInfo: newUser });
      wx.setStorageSync('userInfo', newUser);
    } catch (err) {
      console.error("上传失败", err);
      wx.showToast({ title: '更新失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  // F. 修改昵称
  async onNickNameChange(e) {
    const newName = e.detail.value;
    // 如果是空或者是原来的名字，不处理
    if (!newName || newName === this.data.userInfo.nickName) return;

    await db.collection('users').doc(this.data.userInfo._id).update({
      data: { nickName: newName }
    });
    
    const newUser = { ...this.data.userInfo, nickName: newName };
    this.setData({ userInfo: newUser });
    wx.setStorageSync('userInfo', newUser);
    wx.showToast({ title: '昵称已更新', icon: 'none' });
  },

  // G. 管理员入口跳转
  goToAdmin() {
    wx.navigateTo({
      url: '/pages/adminIndex/adminIndex'
    });
  },

  handleLogout() {
    wx.clearStorageSync();
    this.setData({ userInfo: null, isLogin: false });
  }
});
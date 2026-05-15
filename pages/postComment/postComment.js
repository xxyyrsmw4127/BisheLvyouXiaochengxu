const db = wx.cloud.database();

Page({
  data: {
    attractionId: '',
    content: '',
    isSubmitting: false
  },

  onLoad(options) {
    if (options.attractionId) {
      this.setData({ attractionId: options.attractionId });
    } else {
      wx.showToast({ title: '参数异常', icon: 'error' });
      setTimeout(() => wx.navigateBack(), 1500);
    }
  },

  onInput(e) {
    this.setData({ content: e.detail.value });
  },

  async submitComment() {
    const { attractionId, content, isSubmitting } = this.data;

    if (!content.trim()) {
      wx.showToast({ title: '内容不能为空', icon: 'none' });
      return;
    }

    const userInfo = wx.getStorageSync('userInfo');
    if (!userInfo) {
      wx.showModal({
        title: '提示',
        content: '请先登录后再进行评价',
        success: (res) => {
          if (res.confirm) {
            wx.switchTab({ url: '/pages/userCenter/userCenter' });
          }
        }
      });
      return;
    }

    if (isSubmitting) return;
    this.setData({ isSubmitting: true });
    wx.showLoading({ title: '提交中' });

    try {
      await db.collection('comments').add({
        data: {
          attractionId: attractionId,
          content: content,
          userInfo: {
            nickName: userInfo.nickName,
            avatarUrl: userInfo.avatarUrl
          },
          createTime: db.serverDate()
        }
      });

      wx.hideLoading();
      wx.showToast({ title: '提交成功', icon: 'success' });
      
      // 触发上一页数据刷新
      setTimeout(() => {
        const pages = getCurrentPages();
        const prevPage = pages[pages.length - 2];
        if (prevPage && prevPage.route === 'pages/commentList/commentList') {
          prevPage.refreshData();
        } else if (prevPage && prevPage.route === 'pages/detail/detail') {
          prevPage.loadComments(attractionId);
        }
        wx.navigateBack();
      }, 1500);

    } catch (error) {
      wx.hideLoading();
      console.error('Submit comment error', error);
      wx.showToast({ title: '网络异常', icon: 'error' });
      this.setData({ isSubmitting: false });
    }
  }
});
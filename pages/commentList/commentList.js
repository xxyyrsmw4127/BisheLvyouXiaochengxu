const db = wx.cloud.database();

Page({
  data: {
    attractionId: '',
    comments: [],
    isLoading: false,
    hasMore: true,
    page: 0,
    limit: 15
  },

  onLoad(options) {
    if (options.attractionId) {
      this.setData({ attractionId: options.attractionId });
      this.fetchComments();
    } else {
      wx.showToast({ title: '缺少参数', icon: 'error' });
      setTimeout(() => wx.navigateBack(), 1500);
    }
  },

  onPullDownRefresh() {
    this.refreshData();
  },

  onReachBottom() {
    this.fetchComments();
  },

  refreshData() {
    this.setData({
      comments: [],
      page: 0,
      hasMore: true
    });
    this.fetchComments().then(() => {
      wx.stopPullDownRefresh();
    });
  },

  async fetchComments() {
    if (this.data.isLoading || !this.data.hasMore) return;
    
    this.setData({ isLoading: true });
    wx.showNavigationBarLoading();

    try {
      const res = await db.collection('comments')
        .where({ attractionId: this.data.attractionId })
        .orderBy('createTime', 'desc')
        .skip(this.data.page * this.data.limit)
        .limit(this.data.limit)
        .get();

      const newComments = res.data.map(item => {
        return {
          ...item,
          formatTime: this.formatDate(item.createTime)
        };
      });

      this.setData({
        comments: this.data.comments.concat(newComments),
        page: this.data.page + 1,
        hasMore: newComments.length === this.data.limit,
        isLoading: false
      });
    } catch (error) {
      console.error('Fetch comments error', error);
      wx.showToast({ title: '获取数据异常', icon: 'none' });
      this.setData({ isLoading: false });
    } finally {
      wx.hideNavigationBarLoading();
    }
  },

  formatDate(dateObj) {
    if (!dateObj) return '';
    const date = new Date(dateObj);
    const y = date.getFullYear();
    const m = (date.getMonth() + 1).toString().padStart(2, '0');
    const d = date.getDate().toString().padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  goToPost() {
    wx.navigateTo({
      url: `/pages/postComment/postComment?attractionId=${this.data.attractionId}`
    });
  }
});
Page({
  data: {
    comments: [],
    isLoading: false,
    hasMore: true,
    page: 0,
    limit: 20,
    // 景点名称映射缓存（attractionId -> name）
    attractionMap: {}
  },

  onLoad() {
    this.loadAttractionMap();
    this.loadComments();
  },

  onPullDownRefresh() {
    this.setData({ comments: [], page: 0, hasMore: true });
    this.loadComments().then(() => wx.stopPullDownRefresh());
  },

  onReachBottom() {
    this.loadComments();
  },

  // 先加载景点名称映射，方便展示评论对应哪个景点
  async loadAttractionMap() {
    try {
      const res = await wx.cloud.callFunction({
        name: 'adminAction',
        data: { action: 'list', collection: 'attractions', limit: 100 }
      });
      if (res.result.success) {
        const map = {};
        res.result.data.forEach(item => {
          map[item._id] = item.name;
        });
        this.setData({ attractionMap: map });
      }
    } catch (e) {
      console.error('加载景点映射失败', e);
    }
  },

  async loadComments() {
    if (this.data.isLoading || !this.data.hasMore) return;
    this.setData({ isLoading: true });
    wx.showNavigationBarLoading();

    try {
      const res = await wx.cloud.callFunction({
        name: 'adminAction',
        data: {
          action: 'list',
          collection: 'comments',
          orderBy: { field: 'createTime', order: 'desc' },
          skip: this.data.page * this.data.limit,
          limit: this.data.limit
        }
      });

      if (res.result.success) {
        const newComments = res.result.data.map(item => ({
          ...item,
          attractionName: this.data.attractionMap[item.attractionId] || '未知景点',
          formatTime: this.formatDate(item.createTime)
        }));

        this.setData({
          comments: this.data.comments.concat(newComments),
          page: this.data.page + 1,
          hasMore: newComments.length === this.data.limit
        });
      }
    } catch (e) {
      console.error(e);
      wx.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      this.setData({ isLoading: false });
      wx.hideNavigationBarLoading();
    }
  },

  deleteComment(e) {
    const { id } = e.currentTarget.dataset;
    wx.showModal({
      title: '确认删除',
      content: '确认删除这条评论？',
      success: async (res) => {
        if (!res.confirm) return;
        wx.showLoading({ title: '删除中' });
        try {
          await wx.cloud.callFunction({
            name: 'adminAction',
            data: { action: 'delete', collection: 'comments', docId: id }
          });

          // 从本地列表移除
          const comments = this.data.comments.filter(c => c._id !== id);
          this.setData({ comments });
          wx.showToast({ title: '已删除', icon: 'success' });
        } catch (e) {
          wx.showToast({ title: '删除失败', icon: 'none' });
        } finally {
          wx.hideLoading();
        }
      }
    });
  },

  formatDate(dateObj) {
    if (!dateObj) return '';
    const d = new Date(dateObj);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const h = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${y}-${m}-${day} ${h}:${min}`;
  }
});
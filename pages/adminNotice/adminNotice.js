Page({
  data: {
    notices: [],
    isLoading: false,
    showForm: false,
    editingId: null,
    formContent: ''
  },

  onLoad() {
    this.loadNotices();
  },

  async loadNotices() {
    this.setData({ isLoading: true });
    try {
      const res = await wx.cloud.callFunction({
        name: 'adminAction',
        data: {
          action: 'list',
          collection: 'notices',
          orderBy: { field: 'createTime', order: 'desc' },
          limit: 50
        }
      });
      if (res.result.success) {
        this.setData({ notices: res.result.data });
      }
    } catch (e) {
      console.error(e);
      wx.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  showAddForm() {
    this.setData({ showForm: true, editingId: null, formContent: '' });
  },

  showEditForm(e) {
    const { id, content } = e.currentTarget.dataset;
    this.setData({ showForm: true, editingId: id, formContent: content });
  },

  hideForm() {
    this.setData({ showForm: false, editingId: null, formContent: '' });
  },

  onContentInput(e) {
    this.setData({ formContent: e.detail.value });
  },

  async submitForm() {
    const { formContent, editingId } = this.data;
    if (!formContent.trim()) {
      return wx.showToast({ title: '内容不能为空', icon: 'none' });
    }

    wx.showLoading({ title: '提交中' });
    try {
      if (editingId) {
        await wx.cloud.callFunction({
          name: 'adminAction',
          data: {
            action: 'update',
            collection: 'notices',
            docId: editingId,
            data: { content: formContent }
          }
        });
        wx.showToast({ title: '更新成功', icon: 'success' });
      } else {
        await wx.cloud.callFunction({
          name: 'adminAction',
          data: {
            action: 'add',
            collection: 'notices',
            data: { content: formContent }
          }
        });
        wx.showToast({ title: '添加成功', icon: 'success' });
      }
      this.hideForm();
      this.loadNotices();
    } catch (e) {
      console.error(e);
      wx.showToast({ title: '操作失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  deleteNotice(e) {
    const { id } = e.currentTarget.dataset;
    wx.showModal({
      title: '确认删除',
      content: '删除后不可恢复，确认删除此公告？',
      success: async (res) => {
        if (!res.confirm) return;
        wx.showLoading({ title: '删除中' });
        try {
          await wx.cloud.callFunction({
            name: 'adminAction',
            data: { action: 'delete', collection: 'notices', docId: id }
          });
          wx.showToast({ title: '已删除', icon: 'success' });
          this.loadNotices();
        } catch (e) {
          wx.showToast({ title: '删除失败', icon: 'none' });
        } finally {
          wx.hideLoading();
        }
      }
    });
  },

  formatTime(date) {
    if (!date) return '';
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
});
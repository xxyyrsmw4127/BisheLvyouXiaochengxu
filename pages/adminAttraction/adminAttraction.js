Page({
  data: {
    attractions: [],
    isLoading: false,
    // 表单模式：'list' | 'form'
    mode: 'list',
    editingId: null,
    form: {
      name: '',
      latitude: '',
      longitude: '',
      description: '',
      iconPath: '',
      audioUrl: '',
      images: []      // 云文件ID数组
    }
  },

  onLoad() {
    this.loadAttractions();
  },

  onShow() {
    if (this.data.mode === 'list') {
      this.loadAttractions();
    }
  },

  async loadAttractions() {
    this.setData({ isLoading: true });
    try {
      const res = await wx.cloud.callFunction({
        name: 'adminAction',
        data: {
          action: 'list',
          collection: 'attractions',
          orderBy: { field: 'createTime', order: 'desc' },
          limit: 100
        }
      });
      if (res.result.success) {
        this.setData({ attractions: res.result.data });
      }
    } catch (e) {
      console.error(e);
      wx.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  // ========== 表单相关 ==========
  showAddForm() {
    this.setData({
      mode: 'form',
      editingId: null,
      form: { name: '', latitude: '', longitude: '', description: '', iconPath: '', audioUrl: '', images: [] }
    });
  },

  showEditForm(e) {
    const { item } = e.currentTarget.dataset;
    this.setData({
      mode: 'form',
      editingId: item._id,
      form: {
        name: item.name || '',
        latitude: String(item.latitude || ''),
        longitude: String(item.longitude || ''),
        description: item.description || '',
        iconPath: item.iconPath || '',
        audioUrl: item.audioUrl || '',
        images: item.images || []
      }
    });
  },

  backToList() {
    this.setData({ mode: 'list' });
    this.loadAttractions();
  },

  onFieldInput(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [`form.${field}`]: e.detail.value });
  },

  // 在地图上选点获取坐标
  chooseLocation() {
    wx.chooseLocation({
      success: (res) => {
        this.setData({
          'form.latitude': String(res.latitude),
          'form.longitude': String(res.longitude),
          'form.name': this.data.form.name || res.name || ''
        });
      }
    });
  },

  // 上传景点图片（多选）
  async chooseImages() {
    try {
      const res = await wx.chooseMedia({
        count: 9 - this.data.form.images.length,
        mediaType: ['image'],
        sizeType: ['compressed']
      });

      wx.showLoading({ title: '上传图片中...' });
      const newFileIDs = [];

      for (const file of res.tempFiles) {
        const ext = file.tempFilePath.split('.').pop() || 'png';
        const cloudPath = `attractions/img_${Date.now()}_${Math.random().toString(36).substr(2, 6)}.${ext}`;
        const uploadRes = await wx.cloud.uploadFile({
          cloudPath,
          filePath: file.tempFilePath
        });
        newFileIDs.push(uploadRes.fileID);
      }

      this.setData({
        'form.images': this.data.form.images.concat(newFileIDs)
      });
      wx.hideLoading();
      wx.showToast({ title: '上传成功', icon: 'success' });
    } catch (e) {
      wx.hideLoading();
      if (e.errMsg && e.errMsg.includes('cancel')) return;
      console.error(e);
      wx.showToast({ title: '上传失败', icon: 'none' });
    }
  },

  // 删除已上传的图片
  removeImage(e) {
    const idx = e.currentTarget.dataset.index;
    const images = [...this.data.form.images];
    images.splice(idx, 1);
    this.setData({ 'form.images': images });
  },

  // 上传音频导览文件
  async chooseAudio() {
    try {
      const res = await wx.chooseMessageFile({
        count: 1,
        type: 'file',
        extension: ['mp3', 'wav', 'aac', 'm4a']
      });

      const file = res.tempFiles[0];
      wx.showLoading({ title: '上传音频中...' });

      const ext = file.name.split('.').pop() || 'mp3';
      const cloudPath = `attractions/audio_${Date.now()}.${ext}`;
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath,
        filePath: file.path
      });

      this.setData({ 'form.audioUrl': uploadRes.fileID });
      wx.hideLoading();
      wx.showToast({ title: '音频上传成功', icon: 'success' });
    } catch (e) {
      wx.hideLoading();
      if (e.errMsg && e.errMsg.includes('cancel')) return;
      console.error(e);
      wx.showToast({ title: '音频上传失败', icon: 'none' });
    }
  },

  clearAudio() {
    this.setData({ 'form.audioUrl': '' });
  },

  // 提交表单
  async submitForm() {
    const { form, editingId } = this.data;
    if (!form.name.trim()) {
      return wx.showToast({ title: '景点名称不能为空', icon: 'none' });
    }
    if (!form.latitude || !form.longitude) {
      return wx.showToast({ title: '请填写或选取坐标', icon: 'none' });
    }

    const submitData = {
      name: form.name.trim(),
      latitude: parseFloat(form.latitude),
      longitude: parseFloat(form.longitude),
      description: form.description,
      iconPath: form.iconPath || '/images/marker.png',
      audioUrl: form.audioUrl,
      images: form.images
    };

    wx.showLoading({ title: '保存中' });
    try {
      if (editingId) {
        await wx.cloud.callFunction({
          name: 'adminAction',
          data: { action: 'update', collection: 'attractions', docId: editingId, data: submitData }
        });
        wx.showToast({ title: '更新成功', icon: 'success' });
      } else {
        await wx.cloud.callFunction({
          name: 'adminAction',
          data: { action: 'add', collection: 'attractions', data: submitData }
        });
        wx.showToast({ title: '添加成功', icon: 'success' });
      }
      setTimeout(() => this.backToList(), 500);
    } catch (e) {
      console.error(e);
      wx.showToast({ title: '保存失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  // 删除景点
  deleteAttraction(e) {
    const { id, name } = e.currentTarget.dataset;
    wx.showModal({
      title: '确认删除',
      content: `确认删除景点「${name}」？此操作不可恢复。`,
      success: async (res) => {
        if (!res.confirm) return;
        wx.showLoading({ title: '删除中' });
        try {
          await wx.cloud.callFunction({
            name: 'adminAction',
            data: { action: 'delete', collection: 'attractions', docId: id }
          });
          wx.showToast({ title: '已删除', icon: 'success' });
          this.loadAttractions();
        } catch (e) {
          wx.showToast({ title: '删除失败', icon: 'none' });
        } finally {
          wx.hideLoading();
        }
      }
    });
  }
});
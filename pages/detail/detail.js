// pages/detail/detail.js
const db = wx.cloud.database();

Page({
  data: {
    detail: null, // 景点详细
    attractionId: '',
    // 音频相关
    innerAudioContext: null,
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    currentTimeText: '00:00',
    durationText: '00:00',
    progressPercent: 0,
    // 評論相關
    comments: [],
  },

  onLoad(options) {
    if (options.id) {
      this.setData({
        attractionId: options.id
      });
      // 1. 加载所有数据
      this.loadAllDetail(options.id);
      // 2. 初始化音频播放器
      this.initAudioPlayer();
    } else {
      wx.showToast({ title: '缺少景點 ID', icon: 'error' });
      setTimeout(() => wx.navigateBack(), 1500);
    }
  },

  // 统一加载函数
  loadAllDetail(id) {
    this.loadAttractionDetail(id);
    this.loadComments(id); // 加载评论列表和数量
  },

  // 加载景點詳情
  loadAttractionDetail(id) {
    wx.showLoading({ title: '加载中' });
    db.collection('attractions').doc(id).get().then(res => {
      wx.hideLoading();
      const detail = res.data;
      
      this.setData({ detail: detail });
      
      // 关键：初始化音频源（如果你的数据库字段是 audioUrl，请保持一致）
      if (this.innerAudioContext && detail.audioUrl) {
        this.innerAudioContext.src = detail.audioUrl;
      }
      
      // 提示：如果景點介紹是纯文本，但WXML中使用<rich-text>，需要格式化
      if (detail.description && typeof detail.description === 'string') {
        // 简单的换行符替换为 <br/>，以确保 rich-text 能够渲染文本
        detail.description = detail.description.replace(/\n/g, '<br/>');
        this.setData({ 'detail.description': detail.description });
      }

    }).catch(err => {
      wx.hideLoading();
      wx.showToast({ title: '加载失败', icon: 'error' });
      console.error("加载景點詳情失败", err);
    });
  },

  // 加载评论（解决集合不存在的报错）
  loadComments(id) {
    // 假设你的 comments 集合已创建 (这是解决你之前报错的关键步骤)
    db.collection('comments').where({
      attractionId: id
    }).limit(10).get().then(res => {
      this.setData({
        comments: res.data
      });
    }).catch(err => {
      // 集合不存在的错误会在这里捕获，但如果集合已创建则不会报错
      console.error("获取评论失败", err);
    });
  },

  // 初始化音頻播放器
  initAudioPlayer() {
    this.innerAudioContext = wx.createInnerAudioContext();
    const audio = this.innerAudioContext;

    // 监听：可以播放，此时时长信息是有效的 (解决 00:00/00:00)
    audio.onCanplay(() => {
      if (this.data.duration === 0) {
        this.setData({
          duration: audio.duration,
          durationText: this.formatTime(audio.duration)
        });
      }
    });

    // 监听：播放进度更新
    audio.onTimeUpdate(() => {
      const currentTime = audio.currentTime;
      const duration = this.data.duration;
      this.setData({
        currentTime: currentTime,
        currentTimeText: this.formatTime(currentTime),
        progressPercent: (currentTime / duration) * 100
      });
    });

    // 监听：播放结束
    audio.onEnded(() => {
      this.setData({
        isPlaying: false,
        currentTime: 0,
        currentTimeText: '00:00',
        progressPercent: 0
      });
    });

    // 监听：播放错误
    audio.onError((res) => {
        console.error('音频播放错误', res);
        wx.showToast({
            title: '音頻加載錯誤',
            icon: 'error'
        });
        this.setData({ isPlaying: false });
    });
  },

  // 播放/暂停控制
  togglePlay() {
    if (!this.data.detail || !this.data.detail.audioUrl) {
      wx.showToast({ title: '无导览音频', icon: 'none' });
      return;
    }
    
    if (this.data.isPlaying) {
      this.innerAudioContext.pause();
    } else {
      this.innerAudioContext.play();
    }
    this.setData({ isPlaying: !this.data.isPlaying });
  },

  // 格式化时间函数
  formatTime(s) {
    s = Math.floor(s);
    const m = Math.floor(s / 60);
    s = s % 60;
    return (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s : s);
  },

  // 页面卸载时停止播放音频
  onUnload() {
    if (this.innerAudioContext) {
      this.innerAudioContext.destroy();
    }
  },

  // 跳转到评论列表页
  goToComments() {
    wx.navigateTo({
      url: `/pages/commentList/commentList?attractionId=${this.data.attractionId}`
    });
  }
});
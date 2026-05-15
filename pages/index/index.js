// pages/index/index.js
const app = getApp();
const QQMapWX = require('../../libs/qqmap-wx-jssdk.min.js');
let qqmapsdk;

const CONFIG = {
  isTestMode: true,
  defaultLocation: {
    latitude: 39.9042,
    longitude: 116.4074,
    name: '北京故宫'
  },
  locationCacheTime: 5 * 60 * 1000
};

// 天气图标映射
const WEATHER_ICON_MAP = {
  '晴': '☀️', '多云': '⛅', '阴': '☁️',
  '小雨': '🌦️', '中雨': '🌧️', '大雨': '🌧️', '暴雨': '⛈️',
  '雷阵雨': '⛈️', '小雪': '🌨️', '中雪': '❄️', '大雪': '❄️',
  '雾': '🌫️', '霾': '😷', '沙尘暴': '🌪️'
};

function getWeatherIcon(text) {
  if (!text) return '🌤️';
  for (const key in WEATHER_ICON_MAP) {
    if (text.includes(key)) return WEATHER_ICON_MAP[key];
  }
  return '🌤️';
}

Page({
  data: {
    latitude: 39.9042,
    longitude: 116.4074,
    scale: 16,
    markers: [],
    polylines: [],
    weather: { temp: '--', text: '加载中...', icon: '🌤️' },
    notices: [
      { _id: 'default1', content: '欢迎使用园区智慧导览！' },
      { _id: 'default2', content: '今日有花车巡游，具体时间请查看公告。' }
    ],
    hasLocation: false,
    locationError: false,
    isLoading: false,
    routes: [
      { id: 'gugong_1', name: '故宫中轴经典必游', desc: '最经典的南北中轴线', stops: ['故宫正门', '太和门', '太和殿', '中和殿', '保和殿', '乾清宫', '交泰殿', '坤宁宫', '神武门'] },
      { id: 'gugong_2', name: '故宫深度西线游', desc: '探索宫廷西路建筑', stops: ['故宫正门', '武英殿', '慈宁宫', '寿康宫', '养心殿', '西六宫', '神武门'] },
      { id: 'chengde_1', name: '避暑山庄宫殿精华', desc: '皇家宫殿核心区', stops: ['丽正门', '澹泊敬诚殿', '四知书屋', '烟波致爽殿', '云山胜地楼'] },
      { id: 'chengde_2', name: '避暑山庄湖区风光', desc: '山水湖光一日游', stops: ['水心榭', '月色江声', '如意洲', '烟雨楼', '金山亭', '热河泉'] }
    ],
    currentRoute: null,
    routeInfo: null,
    showRoutePicker: false
  },

  onLoad() {
    if (wx.cloud) {
      wx.cloud.init({ env: 'cloud1-8gg201lj85f3aca8', traceUser: true });
    }
    qqmapsdk = new QQMapWX({ key: 'CIEBZ-BMXCW-KCKRJ-36GEV-WUXFO-FWBKW' });

    this.getUserLocation();
    this.getAttractions();
    this.getNotices();
  },

  onShow() {
    if (this.data.hasLocation) {
      this.getWeather(this.data.longitude, this.data.latitude);
    }
  },

  // ==========================================
  // 定位模块
  // ==========================================
  getUserLocation() {
    if (this.data.isLoading) return;

    if (CONFIG.isTestMode) {
      console.log('【定位】测试模式：使用模拟坐标');
      this.updateLocationState(CONFIG.defaultLocation.latitude, CONFIG.defaultLocation.longitude);
      return;
    }

    this.setData({ isLoading: true });
    console.log('【定位】请求实时物理位置...');

    wx.getLocation({
      type: 'gcj02',
      isHighAccuracy: true,
      highAccuracyExpireTime: 3000,
      success: (res) => {
        console.log('【定位】成功:', res.latitude, res.longitude);
        wx.setStorageSync('lastRealLocation', {
          latitude: res.latitude,
          longitude: res.longitude,
          timestamp: Date.now()
        });
        this.updateLocationState(res.latitude, res.longitude);
      },
      fail: (err) => {
        console.warn('【定位】失败:', err);
        this.fallbackToCacheOrConfig(err);
      }
    });
  },

  fallbackToCacheOrConfig(err) {
    const cached = wx.getStorageSync('lastRealLocation');
    const isCacheValid = cached && cached.timestamp && (Date.now() - cached.timestamp < CONFIG.locationCacheTime);

    if (isCacheValid && !isNaN(cached.latitude) && !isNaN(cached.longitude)) {
      console.log('【定位】降级：使用历史缓存');
      this.updateLocationState(cached.latitude, cached.longitude);
    } else {
      console.log('【定位】彻底失败：使用默认位置');
      this.setData({
        locationError: true,
        hasLocation: false,
        isLoading: false,
        latitude: CONFIG.defaultLocation.latitude,
        longitude: CONFIG.defaultLocation.longitude
      });
      this.getWeather(CONFIG.defaultLocation.longitude, CONFIG.defaultLocation.latitude);
      this.adjustMapView();

      if (err && err.errMsg && (err.errMsg.includes('auth deny') || err.errMsg.includes('authorize'))) {
        this.guideToAuthorize();
      } else {
        wx.showToast({ title: '定位信号弱，请检查GPS', icon: 'none' });
      }
    }
  },

  guideToAuthorize() {
    wx.showModal({
      title: '定位权限受限',
      content: '无法获取您的位置。请前往设置开启定位权限，以获得完整导航体验。',
      confirmText: '去设置',
      cancelText: '暂不',
      success: (res) => {
        if (res.confirm) {
          wx.openSetting({
            success: (settingRes) => {
              if (settingRes.authSetting['scope.userLocation']) {
                wx.showToast({ title: '授权成功，正在定位', icon: 'success' });
                this.getUserLocation();
              }
            }
          });
        }
      }
    });
  },

  updateLocationState(lat, lon) {
    this.setData({
      latitude: parseFloat(lat),
      longitude: parseFloat(lon),
      hasLocation: true,
      locationError: false,
      isLoading: false
    });
    this.getWeather(lon, lat);
    this.adjustMapView();
  },

  reGetLocation() {
    wx.showLoading({ title: '重新获取位置...' });
    wx.removeStorageSync('lastRealLocation');

    if (CONFIG.isTestMode) {
      setTimeout(() => { wx.hideLoading(); this.getUserLocation(); }, 500);
    } else {
      this.setData({ isLoading: false });
      this.getUserLocation();
      wx.hideLoading();
    }
  },

  // ==========================================
  // 业务数据
  // ==========================================
  getWeather(lon, lat) {
    wx.cloud.callFunction({
      name: 'getWeather',
      data: { location: `${lon},${lat}` }
    }).then(res => {
      if (res.result && res.result.success) {
        const { temp, text } = res.result.data;
        this.setData({
          'weather.temp': temp,
          'weather.text': text,
          'weather.icon': getWeatherIcon(text)
        });
      }
    }).catch(err => console.error('天气获取失败', err));
  },

  getNotices() {
    const db = wx.cloud.database();
    db.collection('notices').orderBy('createTime', 'desc').limit(5).get().then(res => {
      if (res.data.length > 0) {
        this.setData({ notices: res.data });
      }
    }).catch(err => console.warn('公告获取失败', err));
  },

  onNoticeTap(e) {
    const id = e.currentTarget.dataset.id;
    if (id && !id.startsWith('default')) {
      wx.navigateTo({ url: `/pages/noticeDetail/noticeDetail?id=${id}` });
    }
  },

  async getAttractions() {
    wx.showLoading({ title: '加载地图中...' });
    const db = wx.cloud.database();
    const collection = db.collection('attractions');
    try {
      const { total } = await collection.count();
      if (total === 0) { wx.hideLoading(); return; }
      const batchTimes = Math.ceil(total / 20);
      const tasks = [];
      for (let i = 0; i < batchTimes; i++) {
        tasks.push(collection.skip(i * 20).limit(20).get());
      }
      const resList = await Promise.all(tasks);
      const dataList = resList.reduce((acc, cur) => acc.concat(cur.data), []);
      const markers = dataList.map((item, index) => ({
        id: index,
        dbId: item._id,
        latitude: parseFloat(item.latitude),
        longitude: parseFloat(item.longitude),
        width: 30,
        height: 30,
        iconPath: item.iconPath || '/images/marker.png',
        callout: {
          content: item.name,
          padding: 10,
          borderRadius: 5,
          display: 'ALWAYS',
          fontSize: 13,
          color: '#333333'
        }
      }));
      this.setData({ markers });
      wx.hideLoading();
      this.adjustMapView();
    } catch (err) {
      console.error('景点加载失败', err);
      wx.hideLoading();
    }
  },

  adjustMapView() {
    const { markers, latitude, longitude } = this.data;
    if (!markers.length) return;
    const mapCtx = wx.createMapContext('parkMap');
    setTimeout(() => {
      mapCtx.includePoints({
        points: [{ latitude, longitude }, ...markers],
        padding: [80, 80, 80, 80]
      });
    }, 500);
  },

  // ==========================================
  // 路线规划
  // ==========================================
  getSingleRouteSegment(from, to) {
    return new Promise((resolve, reject) => {
      qqmapsdk.direction({
        mode: 'walking',
        from,
        to,
        success: (res) => {
          if (res.status === 0) {
            const coors = res.result.routes[0].polyline;
            const pl = [];
            const kr = 1000000;
            for (let i = 2; i < coors.length; i++) {
              coors[i] = Number(coors[i - 2]) + Number(coors[i]) / kr;
            }
            for (let i = 0; i < coors.length; i += 2) {
              pl.push({ latitude: coors[i], longitude: coors[i + 1] });
            }
            resolve({
              points: pl,
              distance: res.result.routes[0].distance,
              duration: res.result.routes[0].duration
            });
          } else {
            reject(res.message);
          }
        },
        fail: reject
      });
    });
  },

  async selectRoute(e) {
    const routeId = e.currentTarget.dataset.id;
    const route = this.data.routes.find(r => r.id === routeId);
    if (!route || !route.stops.length) return;

    const cacheKey = `route_cache_${routeId}`;
    const cachedData = wx.getStorageSync(cacheKey);
    if (cachedData) {
      this.renderRoute(cachedData, route);
      wx.showToast({ title: '加载成功', icon: 'success' });
      return;
    }

    const targetAttractions = route.stops
      .map(s => this.data.markers.find(m => m.callout.content === s))
      .filter(m => !!m);

    if (!targetAttractions.length) {
      return wx.showToast({ title: '缺少景点坐标数据', icon: 'none' });
    }

    const allNodes = [
      { latitude: this.data.latitude, longitude: this.data.longitude },
      ...targetAttractions
    ];

    wx.showLoading({ title: '智能规划中...', mask: true });

    try {
      const segments = [];
      for (let i = 0; i < allNodes.length - 1; i++) {
        segments.push(await this.getSingleRouteSegment(allNodes[i], allNodes[i + 1]));
        if (i < allNodes.length - 2) {
          await new Promise(r => setTimeout(r, 250));
        }
      }
      const finalPoints = segments.reduce((acc, cur) => acc.concat(cur.points), []);
      const totalDist = segments.reduce((acc, cur) => acc + cur.distance, 0);
      const totalDur = segments.reduce((acc, cur) => acc + cur.duration, 0);

      const routeData = { points: finalPoints, distance: totalDist, duration: totalDur };
      wx.setStorageSync(cacheKey, routeData);
      this.renderRoute(routeData, route);

      wx.hideLoading();
    } catch (err) {
      wx.hideLoading();
      console.error('路线规划失败', err);
      wx.showToast({ title: '规划失败，请重试', icon: 'none' });
    }
  },

  renderRoute(routeData, route) {
    const { points, distance, duration } = routeData;
    const distStr = distance > 1000 ? (distance / 1000).toFixed(1) + '公里' : distance + '米';
    const durStr = duration > 60 ? Math.round(duration / 60) + '小时' + (duration % 60) + '分钟' : duration + '分钟';

    this.setData({
      polylines: [{
        points,
        color: '#07c160',
        width: 6,
        arrowLine: true,
        borderColor: '#05a14e',
        borderWidth: 1
      }],
      currentRoute: route,
      routeInfo: {
        distance: distStr,
        duration: durStr,
        stopsCount: route.stops.length
      },
      showRoutePicker: false
    });

    wx.createMapContext('parkMap').includePoints({
      points,
      padding: [100, 80, 200, 80]
    });
  },

  // ==========================================
  // 交互事件
  // ==========================================
  onMarkerTap(e) {
    const markerId = e.detail.markerId || e.markerId;
    const target = this.data.markers.find(m => m.id === markerId);
    if (target) {
      wx.navigateTo({ url: `/pages/detail/detail?id=${target.dbId}` });
    }
  },

  moveToLocation() {
    if (this.data.hasLocation) {
      wx.createMapContext('parkMap').moveToLocation();
    } else {
      this.reGetLocation();
    }
  },

  showRoutePicker() {
    this.setData({ showRoutePicker: true });
  },

  hideRoutePicker() {
    this.setData({ showRoutePicker: false });
  },

  clearRoute() {
    this.setData({
      polylines: [],
      currentRoute: null,
      routeInfo: null
    });
    wx.showToast({ title: '已清除路线', icon: 'success' });
    this.adjustMapView();
  },

  refreshWeather() {
    this.getWeather(this.data.longitude, this.data.latitude);
    wx.showToast({ title: '刷新中...', icon: 'loading', duration: 1000 });
  },

  goToUserCenter() {
    wx.navigateTo({ url: '/pages/userCenter/userCenter' });
  },

  showLocationInfo() {
    if (this.data.hasLocation) {
      wx.showModal({
        title: '当前位置',
        content: `纬度: ${this.data.latitude.toFixed(6)}\n经度: ${this.data.longitude.toFixed(6)}`,
        showCancel: false
      });
    } else {
      wx.showToast({ title: '暂无定位信息', icon: 'none' });
    }
  }
});
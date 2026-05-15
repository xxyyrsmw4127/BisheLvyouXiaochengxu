const cloud = require('wx-server-sdk');
const axios = require('axios');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

exports.main = async (event, context) => {
  const { location } = event; // 格式："116.40,39.90"
  const apiKey = "5357a05d7a5a3abc00d738e0e6ed7e28"; 

  try {
    // 1. 先用经纬度换取城市 adcode (逆地理编码)
    const regeoRes = await axios.get('https://restapi.amap.com/v3/geocode/regeo', {
      params: {
        location: location,
        key: apiKey
      }
    });

    const adcode = regeoRes.data.regeocode.addressComponent.adcode;

    // 2. 再用 adcode 查询天气
    const weatherRes = await axios.get('https://restapi.amap.com/v3/weather/weatherInfo', {
      params: {
        city: adcode,
        key: apiKey,
        extensions: 'base' // base:实况天气, all:预报天气
      }
    });

    if (weatherRes.data.status === "1") {
      const live = weatherRes.data.lives[0];
      return {
        success: true,
        data: {
          temp: live.temperature, // 温度
          text: live.weather,     // 天气现象
          city: live.city         // 城市名
        }
      };
    } else {
      return { success: false, msg: "天气查询失败" };
    }

  } catch (err) {
    console.error(err);
    return { success: false, error: err };
  }
};
const AZIMUTH_MAP = {
  0: '正面拍摄',
  45: '右前方45度角',
  90: '右侧面拍摄',
  135: '右后方斜侧',
  180: '背面拍摄',
  225: '左后方斜侧',
  270: '左侧面拍摄',
  315: '左前方斜侧',
  360: '正面拍摄（完整一圈）',
}

const ELEVATION_MAP = {
  high: '俯视',
  mid_high: '微俯视',
  level: '平视',
  mid_low: '微仰视',
  low: '仰视',
}

const DISTANCE_MAP = {
  extreme_close: '极特写镜头',
  close: '特写镜头',
  medium: '中景镜头',
  wide: '广角远景',
  extreme_wide: '超远景/大全景',
}

function getClosestAzimuth(deg) {
  const normalized = ((deg % 360) + 360) % 360
  const keys = Object.keys(AZIMUTH_MAP).map(Number).sort((a, b) => a - b)
  let closest = keys[0]
  let minDist = Math.abs(normalized - keys[0])
  for (const k of keys) {
    const dist = Math.min(Math.abs(normalized - k), 360 - Math.abs(normalized - k))
    if (dist < minDist) {
      minDist = dist
      closest = k
    }
  }
  return { angle: closest, description: AZIMUTH_MAP[closest] }
}

function getClosestElevation(deg) {
  const normalized = Math.max(-90, Math.min(90, deg))
  if (normalized > 45) return { type: 'high', description: ELEVATION_MAP.high }
  if (normalized > 10) return { type: 'mid_high', description: ELEVATION_MAP.mid_high }
  if (normalized > -10) return { type: 'level', description: ELEVATION_MAP.level }
  if (normalized > -45) return { type: 'mid_low', description: ELEVATION_MAP.mid_low }
  return { type: 'low', description: ELEVATION_MAP.low }
}

function getClosestDistance(dist, minDist = 1, maxDist = 10) {
  const ratio = (dist - minDist) / (maxDist - minDist)
  if (ratio < 0.15) return { type: 'extreme_close', description: DISTANCE_MAP.extreme_close }
  if (ratio < 0.35) return { type: 'close', description: DISTANCE_MAP.close }
  if (ratio < 0.65) return { type: 'medium', description: DISTANCE_MAP.medium }
  if (ratio < 0.85) return { type: 'wide', description: DISTANCE_MAP.wide }
  return { type: 'extreme_wide', description: DISTANCE_MAP.extreme_wide }
}

export function cameraToPrompt(azimuth, elevation, distance, minDist, maxDist) {
  const az = getClosestAzimuth(azimuth)
  const el = getClosestElevation(elevation)
  const dist = getClosestDistance(distance, minDist, maxDist)
  const range = maxDist - minDist
  const distRatio = range > 0 ? (distance - minDist) / range : 0.5

  const parts = []
  parts.push(`方位角${azimuth.toFixed(0)}°${az.description}`)

  if (Math.abs(elevation) < 1) {
    parts.push(`仰角0°平视`)
  } else {
    parts.push(`仰角${elevation.toFixed(0)}°${el.description}`)
  }

  parts.push(`距离${distance.toFixed(1)}米${dist.description}`)

  let style = ''

  if (el.type === 'high') {
    style += '高角度鸟瞰视角，俯瞰全貌。'
  } else if (el.type === 'mid_high') {
    style += '微俯视角，突出主体轮廓与纵深。'
  } else if (el.type === 'mid_low') {
    style += '微仰视角，强调主体高度与气场。'
  } else if (el.type === 'low') {
    style += '低角度仰拍，构图宏伟充满张力。'
  }

  if (dist.type === 'extreme_close') {
    style += '极致特写，精准捕捉细节纹理。'
  } else if (dist.type === 'close') {
    style += '近距离特写，强调主体质感与神态。'
  } else if (dist.type === 'extreme_wide') {
    style += '超广全景，展现环境全貌与空间关系。'
  } else if (dist.type === 'wide') {
    style += '广角远景，融入周边环境氛围。'
  }

  let atmosphere = ''
  if (distRatio < 0.33) atmosphere = '营造亲密聚焦的氛围。'
  else if (distRatio > 0.66) atmosphere = '营造广阔史诗般的氛围。'
  else atmosphere = '营造亲切自然的氛围。'

  return `镜头语言：${parts.join('，')}。${atmosphere}${style}电影级画质，专业打光，景深效果，画面构图讲究。`
}

export function getParamDisplay(azimuth, elevation, distance) {
  return {
    azimuth: Math.round(((azimuth % 360) + 360) % 360),
    elevation: Math.round(Math.max(-90, Math.min(90, elevation))),
    distance: distance.toFixed(1),
    azimuthDesc: getClosestAzimuth(azimuth).description,
    elevationDesc: getClosestElevation(elevation).description,
    distanceDesc: getClosestDistance(distance).description,
  }
}

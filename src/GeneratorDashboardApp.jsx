// GeneratorDashboardApp.jsx
import React, { useState, useEffect, useRef } from 'react'
import {
  Activity,
  Zap,
  Thermometer,
  Radio,
  Droplets,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Wifi,
  WifiOff
} from 'lucide-react'

const GeneratorDashboardApp = ({ hostOverride } = {}) => {
  const [units, setUnits] = useState([])
  const [totalPower, setTotalPower] = useState(0)
  const [activeUnits, setActiveUnits] = useState(0)
  const [alerts, setAlerts] = useState([])
  const [isConnected, setIsConnected] = useState(false)
  const [lastUpdate, setLastUpdate] = useState(null)

  const NODE_RED_HOST =
    hostOverride || import.meta.env.VITE_NODE_RED_HOST || 'localhost:1880'
  const WS_URL = `ws://${NODE_RED_HOST}/ws/generator`
  const API_URL = `http://${NODE_RED_HOST}/api/units`

  const wsRef = useRef(null)
  const backoffRef = useRef({ tries: 0, timeout: null })

  // ----- Fetch Initial Data & WebSocket -----
  useEffect(() => {
    let mounted = true

    const fetchInitialData = async () => {
      try {
        const res = await fetch(API_URL)
        const data = await res.json()
        if (!mounted) return
        if (data.units) {
          setUnits(data.units)
          setTotalPower(data.totalPower || 0)
          setActiveUnits(data.activeUnits || 0)
          updateAlerts(data.units)
        }
      } catch (err) {
        console.error('❌ ดึงข้อมูลเริ่มต้นไม่สำเร็จ:', err)
      }
    }

    fetchInitialData()

    const connectWs = () => {
      if (!mounted) return
      try {
        const ws = new WebSocket(WS_URL)
        wsRef.current = ws

        ws.onopen = () => {
          console.log('✅ WebSocket Connected')
          setIsConnected(true)
          backoffRef.current.tries = 0
        }

        ws.onmessage = (ev) => {
          try {
            const data = JSON.parse(ev.data)
            if (data.type === 'update' && data.units) {
              setUnits(data.units)
              setTotalPower(data.totalPower || 0)
              setActiveUnits(data.activeUnits || 0)
              setLastUpdate(new Date(data.timestamp || Date.now()))
              updateAlerts(data.units)
            }
          } catch (e) {
            console.error('❌ ข้อมูล WebSocket ผิดพลาด', e)
          }
        }

        ws.onerror = (err) => {
          console.error('❌ WebSocket error', err)
          setIsConnected(false)
        }

        ws.onclose = () => {
          console.log('⚠️ WebSocket Disconnected')
          setIsConnected(false)
          const tries = backoffRef.current.tries
          const delay = Math.min(30000, 1000 * 2 ** tries)
          backoffRef.current.tries = tries + 1
          backoffRef.current.timeout = setTimeout(connectWs, delay)
        }
      } catch (err) {
        console.error('❌ WS connect failed', err)
        setIsConnected(false)
      }
    }

    connectWs()

    return () => {
      mounted = false
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.close()
      }
      if (backoffRef.current.timeout) clearTimeout(backoffRef.current.timeout)
    }
  }, [API_URL, WS_URL])

  // ----- Alerts Logic -----
  const updateAlerts = (unitsData) => {
    const newAlerts = []
    unitsData.forEach((unit) => {
      if (unit.tempStatus === 'CRITICAL') {
        newAlerts.push({
          unitId: unit.id,
          type: 'อุณหภูมิสูงผิดปกติ',
          value: `${(unit.temperature || 0).toFixed(1)}°C`,
          severity: 'critical'
        })
      }
      if (unit.vibStatus === 'CRITICAL') {
        newAlerts.push({
          unitId: unit.id,
          type: 'แรงสั่นสะเทือนสูง',
          value: `${(unit.vibration || 0).toFixed(1)} mm/s`,
          severity: 'critical'
        })
      }
      if (unit.levelStatus === 'WARNING') {
        newAlerts.push({
          unitId: unit.id,
          type: 'ระดับน้ำมันต่ำ',
          value: `${(unit.level || 0).toFixed(1)} L`,
          severity: 'warning'
        })
      }
      if (unit.rpmStatus === 'WARNING') {
        newAlerts.push({
          unitId: unit.id,
          type: 'รอบเครื่องต่ำ',
          value: `${unit.rpm || 0} RPM`,
          severity: 'warning'
        })
      }
    })
    setAlerts(newAlerts.slice(0, 10)) // แสดงล่าสุด 10 รายการ
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'CRITICAL':
        return 'text-red-500 bg-red-100'
      case 'WARNING':
        return 'text-yellow-600 bg-yellow-100'
      default:
        return 'text-green-500 bg-green-100'
    }
  }

  const getStatusIcon = (status) => {
    switch (status) {
      case 'CRITICAL':
        return <XCircle className="w-4 h-4" />
      case 'WARNING':
        return <AlertTriangle className="w-4 h-4" />
      default:
        return <CheckCircle className="w-4 h-4" />
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white p-6">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-4xl font-bold flex items-center gap-3">
              <Zap className="w-10 h-10 text-yellow-400" />
              ระบบมอนิเตอร์เครื่องกำเนิดไฟฟ้า
            </h1>
            <p className="text-slate-400 mt-2">แดชบอร์ดแสดงผลแบบเรียลไทม์</p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              {isConnected ? (
                <>
                  <Wifi className="w-5 h-5 text-green-500" />
                  <span className="text-sm font-semibold text-green-500">เชื่อมต่อแล้ว</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-5 h-5 text-red-500" />
                  <span className="text-sm font-semibold text-red-500">ขาดการเชื่อมต่อ</span>
                </>
              )}
            </div>
            {lastUpdate && (
              <span className="text-xs text-slate-400">
                อัปเดตล่าสุด: {lastUpdate.toLocaleTimeString('th-TH')}
              </span>
            )}
          </div>
        </div>

        {/* สถิติรวม */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl p-6 shadow-lg">
            <p className="text-blue-200 text-sm">กำลังไฟรวม</p>
            <p className="text-4xl font-bold">{totalPower.toFixed(0)}</p>
            <p className="text-blue-200 text-sm">วัตต์</p>
          </div>
          <div className="bg-gradient-to-br from-green-600 to-green-700 rounded-xl p-6 shadow-lg">
            <p className="text-green-200 text-sm">เครื่องที่ทำงาน</p>
            <p className="text-4xl font-bold">{activeUnits}</p>
            <p className="text-green-200 text-sm">เครื่อง</p>
          </div>
          <div className="bg-gradient-to-br from-purple-600 to-purple-700 rounded-xl p-6 shadow-lg">
            <p className="text-purple-200 text-sm">สถานะระบบ</p>
            <p className="text-4xl font-bold">{alerts.length === 0 ? 'ปกติ' : 'มีแจ้งเตือน'}</p>
            <p className="text-purple-200 text-sm">{alerts.length} รายการ</p>
          </div>
        </div>
      </div>

      {/* Units & Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {units.length === 0 ? (
              <div className="col-span-full text-center py-12 text-slate-400">
                รอข้อมูลจาก WebSocket...
              </div>
            ) : (
              units.map((unit) => (
                <div
                  key={unit.id}
                  className="bg-slate-800 rounded-xl p-5 shadow-xl border border-slate-700"
                >
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xl font-bold text-blue-400">{unit.id.toUpperCase()}</h3>
                    <div
                      className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1 ${getStatusColor(
                        unit.rpmStatus
                      )}`}
                    >
                      {getStatusIcon(unit.rpmStatus)}
                      {unit.rpmStatus}
                    </div>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="flex items-center gap-1">
                        <Activity className="w-4 h-4" /> RPM
                      </span>
                      <span>{unit.rpm}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="flex items-center gap-1">
                        <Zap className="w-4 h-4 text-yellow-400" /> Power
                      </span>
                      <span>{unit.power} W</span>
                    </div>
                    <div className="flex justify-between">
                      <span className={`flex items-center gap-1 ${getStatusColor(unit.tempStatus)}`}>
                        <Thermometer className="w-4 h-4" /> Temp
                      </span>
                      <span>{unit.temperature?.toFixed(1)}°C</span>
                    </div>
                    <div className="flex justify-between">
                      <span className={`flex items-center gap-1 ${getStatusColor(unit.vibStatus)}`}>
                        <Radio className="w-4 h-4" /> Vibration
                      </span>
                      <span>{unit.vibration?.toFixed(1)} mm/s</span>
                    </div>
                    <div className="flex justify-between">
                      <span className={`flex items-center gap-1 ${getStatusColor(unit.levelStatus)}`}>
                        <Droplets className="w-4 h-4" /> Level
                      </span>
                      <span>{unit.level?.toFixed(1)} L</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Alerts */}
        <div className="lg:col-span-1">
          <div className="bg-slate-800 rounded-xl p-5 shadow-xl border border-slate-700 sticky top-6">
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
              <AlertTriangle className="w-6 h-6 text-yellow-400" /> แจ้งเตือนล่าสุด
            </h3>
            {alerts.length === 0 ? (
              <div className="text-center py-8">
                <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-3" />
                <p className="text-slate-400">ระบบปกติ</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[600px] overflow-y-auto">
                {alerts.map((alert, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-lg border-l-4 ${
                      alert.severity === 'critical'
                        ? 'bg-red-900/30 border-red-500'
                        : 'bg-yellow-900/30 border-yellow-500'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-1">
                      <span className="font-bold text-sm">{alert.unitId.toUpperCase()}</span>
                      <span
                        className={`text-xs px-2 py-1 rounded text-white ${
                          alert.severity === 'critical' ? 'bg-red-500' : 'bg-yellow-500'
                        }`}
                      >
                        {alert.severity.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-sm text-slate-300">{alert.type}</p>
                    <p className="text-xs text-slate-400 mt-1">{alert.value}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-8 text-center text-slate-500 text-sm">
        🔌 เชื่อมต่อกับ: {NODE_RED_HOST} | ระบบมอนิเตอร์เครื่องกำเนิดไฟฟ้า v2.0
      </div>
    </div>
  )
}

export default GeneratorDashboardApp

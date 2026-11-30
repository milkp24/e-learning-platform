import { useState, useEffect, useMemo } from "react";
import {
  LuLayers,
  LuPlus,
  LuTrash2,
  LuArrowRight,
  LuRotateCcw,
  LuCheck,
  LuWorkflow,
  LuCpu,
  LuRadio,
  LuServer,
  LuDatabase,
  LuLayoutDashboard,
  LuSparkles,
  LuInfo,
} from "react-icons/lu";

/**
 * ArchitectureBuilderQuestion Component
 * ออกแบบสถาปัตยกรรมระบบ IoT แบบครบวงจร (Full-Stack IoT Architecture Canvas)
 * รองรับ:
 * - กล่องเลือกอุปกรณ์/เลเยอร์จาก Palette (Edge, Network, Cloud, App)
 * - การเชื่อมต่อเส้นทางข้อมูล (Directional Connections: Source -> Target)
 * - การตรวจสอบความสัมพันธ์และลบเส้นทางที่ไม่ถูกต้อง
 * - การส่งคำตอบตามรูปแบบ { nodes: [...], connections: [[src, tgt], ...] }
 * ปฏิบัติตาม Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function ArchitectureBuilderQuestion({
  question,
  questionIndex,
  currentAnswer,
  onUpdateAnswer,
}) {
  const palette = useMemo(() => {
    return (
      question.palette || [
        "Physical World",
        "Sensor",
        "ESP32",
        "Wi-Fi",
        "BLE",
        "LoRaWAN",
        "4G/5G",
        "MQTT",
        "IoT Platform",
        "Database",
        "Dashboard",
        "Rule Engine",
        "Actuator",
        "Analytics",
        "AI",
        "Alert",
        "Human",
      ]
    );
  }, [question.palette]);

  // Initial nodes and connections state
  const [activeNodes, setActiveNodes] = useState(
    currentAnswer?.nodes || [
      "Physical World",
      "Sensor",
      "ESP32",
      "Wi-Fi",
      "MQTT",
      "IoT Platform",
      "Database",
      "Dashboard",
      "Rule Engine",
      "Actuator",
    ]
  );

  const [connections, setConnections] = useState(
    currentAnswer?.connections || [
      ["Physical World", "Sensor"],
      ["Sensor", "ESP32"],
      ["ESP32", "Wi-Fi"],
      ["Wi-Fi", "MQTT"],
      ["MQTT", "IoT Platform"],
      ["IoT Platform", "Database"],
      ["IoT Platform", "Dashboard"],
      ["IoT Platform", "Rule Engine"],
      ["Rule Engine", "Actuator"],
      ["Actuator", "Physical World"],
    ]
  );

  const [selectedSource, setSelectedSource] = useState("");
  const [selectedTarget, setSelectedTarget] = useState("");

  // Notify parent on change
  useEffect(() => {
    onUpdateAnswer({
      nodes: activeNodes,
      connections: connections,
    });
  }, [activeNodes, connections, onUpdateAnswer]);

  const handleToggleNode = (nodeName) => {
    if (activeNodes.includes(nodeName)) {
      // Remove node and any connected edges
      setActiveNodes((prev) => prev.filter((n) => n !== nodeName));
      setConnections((prev) =>
        prev.filter(([src, tgt]) => src !== nodeName && tgt !== nodeName)
      );
      if (selectedSource === nodeName) setSelectedSource("");
      if (selectedTarget === nodeName) setSelectedTarget("");
    } else {
      setActiveNodes((prev) => [...prev, nodeName]);
    }
  };

  const handleAddConnection = () => {
    if (!selectedSource || !selectedTarget) return;
    if (selectedSource === selectedTarget) return;

    const exists = connections.some(
      ([src, tgt]) => src === selectedSource && tgt === selectedTarget
    );
    if (!exists) {
      setConnections((prev) => [...prev, [selectedSource, selectedTarget]]);
    }
    setSelectedSource("");
    setSelectedTarget("");
  };

  const handleRemoveConnection = (idxToRemove) => {
    setConnections((prev) => prev.filter((_, idx) => idx !== idxToRemove));
  };

  const handleResetToSmartGardenStandard = () => {
    const standardNodes = [
      "Physical World",
      "Sensor",
      "ESP32",
      "Wi-Fi",
      "MQTT",
      "IoT Platform",
      "Database",
      "Dashboard",
      "Rule Engine",
      "Actuator",
    ];
    const standardConnections = [
      ["Physical World", "Sensor"],
      ["Sensor", "ESP32"],
      ["ESP32", "Wi-Fi"],
      ["Wi-Fi", "MQTT"],
      ["MQTT", "IoT Platform"],
      ["IoT Platform", "Database"],
      ["IoT Platform", "Dashboard"],
      ["IoT Platform", "Rule Engine"],
      ["Rule Engine", "Actuator"],
      ["Actuator", "Physical World"],
    ];
    setActiveNodes(standardNodes);
    setConnections(standardConnections);
    setSelectedSource("");
    setSelectedTarget("");
  };

  const handleClearAll = () => {
    setActiveNodes([]);
    setConnections([]);
    setSelectedSource("");
    setSelectedTarget("");
  };

  // Node icon helper
  const getNodeIcon = (node) => {
    const n = node.toLowerCase();
    if (n.includes("esp") || n.includes("cpu") || n.includes("controller"))
      return <LuCpu className="h-4 w-4" />;
    if (n.includes("wi-fi") || n.includes("ble") || n.includes("lora") || n.includes("mqtt"))
      return <LuRadio className="h-4 w-4" />;
    if (n.includes("platform") || n.includes("server") || n.includes("engine"))
      return <LuServer className="h-4 w-4" />;
    if (n.includes("data") || n.includes("storage"))
      return <LuDatabase className="h-4 w-4" />;
    if (n.includes("dash") || n.includes("ui"))
      return <LuLayoutDashboard className="h-4 w-4" />;
    return <LuLayers className="h-4 w-4" />;
  };

  return (
    <div className="space-y-4">
      {/* ส่วนหัวคำถาม */}
      <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E9E7] pb-3 mb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#26332F] text-xs font-bold text-white font-mono">
              {questionIndex + 1}
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#6B7773]">
              ออกแบบสถาปัตยกรรมระบบ IoT (Architecture Builder)
            </span>

            {question.skill && (
              <span className="rounded-md bg-[#26332F] px-2 py-0.5 text-[11px] font-bold text-white font-mono">
                {question.skill}
              </span>
            )}

            <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-800">
              {question.difficulty || "ท้าทาย"}
            </span>
          </div>

          <span className="rounded-md bg-[#ABD1C6]/30 px-2.5 py-1 text-xs font-bold text-[#26332F]">
            {question.points ?? 10} คะแนน
          </span>
        </div>

        {/* บริบทโจทย์ */}
        {question.scenario && (
          <div className="rounded-xl border border-[#ABD1C6] bg-[#ABD1C6]/15 p-4 mb-3">
            <div className="flex items-center gap-2 mb-1.5 text-[#26332F]">
              <LuWorkflow className="h-4 w-4 shrink-0 text-[#26332F]" aria-hidden="true" />
              <h4 className="text-xs font-bold uppercase tracking-wider">
                ภารกิจการออกแบบสถาปัตยกรรม (Mission Architecture)
              </h4>
            </div>
            <p className="text-xs sm:text-sm font-medium text-[#26332F] leading-relaxed">
              {question.scenario}
            </p>
          </div>
        )}

        <h3 className="text-base sm:text-lg font-bold text-[#26332F] leading-relaxed">
          {question.question_text}
        </h3>

        <div className="mt-3 flex items-start gap-2 text-xs text-[#6B7773] bg-[#FAFAFA] border border-[#E5E9E7] p-3 rounded-xl">
          <LuInfo className="h-4 w-4 shrink-0 text-[#26332F] mt-0.5" />
          <p>
            คำแนะนำ: เลือกอุปกรณ์จากกล่องเครื่องมือ (Palette) ด้านล่าง
            และกำหนดการเชื่อมโยงทิศทางข้อมูลจากต้นทางไปยังปลายทางให้ครบตามสถาปัตยกรรม IoT
            (Physical World &rarr; Edge &rarr; Connectivity &rarr; Cloud &rarr; Applications)
          </p>
        </div>
      </div>

      {/* กล่องเลือกอุปกรณ์ (Component Palette) */}
      <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <LuLayers className="h-4 w-4 text-[#26332F]" aria-hidden="true" />
            <h4 className="text-sm font-bold text-[#26332F]">
              คลังอุปกรณ์และเลเยอร์ในระบบ (Component Palette)
            </h4>
          </div>
          <span className="text-xs text-[#6B7773]">
            คลิกเพื่อเลือก/ยกเลิกใช้งาน ({activeNodes.length} ชิ้นที่เลือก)
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {palette.map((node) => {
            const isSelected = activeNodes.includes(node);
            return (
              <button
                key={node}
                type="button"
                onClick={() => handleToggleNode(node)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  isSelected
                    ? "bg-[#26332F] text-white shadow-2xs ring-1 ring-[#ABD1C6]"
                    : "bg-[#FAFAFA] border border-[#E5E9E7] text-[#6B7773] hover:border-[#ABD1C6]"
                }`}
              >
                {getNodeIcon(node)}
                <span>{node}</span>
                {isSelected ? (
                  <LuCheck className="h-3 w-3 text-[#ABD1C6]" />
                ) : (
                  <LuPlus className="h-3 w-3 text-[#6B7773]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* เครื่องมือเชื่อมต่อความสัมพันธ์ (Connection Builder) */}
      <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E9E7] pb-3">
          <div className="flex items-center gap-2">
            <LuWorkflow className="h-4 w-4 text-[#26332F]" aria-hidden="true" />
            <h4 className="text-sm font-bold text-[#26332F]">
              กำหนดเส้นทางข้อมูล (Add Directional Link)
            </h4>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetToSmartGardenStandard}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#ABD1C6] bg-[#ABD1C6]/20 px-2.5 py-1 text-xs font-bold text-[#26332F] hover:bg-[#ABD1C6]/40 transition cursor-pointer"
            >
              <LuRotateCcw className="h-3 w-3" />
              <span>ใช้แม่แบบ Smart Garden</span>
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 hover:text-rose-800 transition cursor-pointer"
            >
              <LuTrash2 className="h-3 w-3" />
              <span>ล้างทั้งหมด</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="w-full sm:flex-1">
            <label className="block text-[11px] font-bold text-[#6B7773] mb-1">
              ต้นทางข้อมูล (Source Node)
            </label>
            <select
              value={selectedSource}
              onChange={(e) => setSelectedSource(e.target.value)}
              className="w-full rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-2.5 text-xs font-bold text-[#26332F] focus:outline-none focus:ring-2 focus:ring-[#26332F]"
            >
              <option value="">-- เลือกต้นทาง --</option>
              {activeNodes.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>

          <div className="shrink-0 pt-4 hidden sm:block text-[#6B7773]">
            <LuArrowRight className="h-5 w-5" />
          </div>

          <div className="w-full sm:flex-1">
            <label className="block text-[11px] font-bold text-[#6B7773] mb-1">
              ปลายทางข้อมูล (Target Node)
            </label>
            <select
              value={selectedTarget}
              onChange={(e) => setSelectedTarget(e.target.value)}
              className="w-full rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-2.5 text-xs font-bold text-[#26332F] focus:outline-none focus:ring-2 focus:ring-[#26332F]"
            >
              <option value="">-- เลือกปลายทาง --</option>
              {activeNodes.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-auto pt-0 sm:pt-4">
            <button
              type="button"
              disabled={!selectedSource || !selectedTarget || selectedSource === selectedTarget}
              onClick={handleAddConnection}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#26332F] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#26332F]/90 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-xs"
            >
              <LuPlus className="h-4 w-4" />
              <span>เพิ่มเส้นทาง</span>
            </button>
          </div>
        </div>

        {/* รายการเส้นทางข้อมูลที่มีอยู่ (Active Connections) */}
        <div>
          <span className="block text-xs font-bold uppercase tracking-wider text-[#6B7773] mb-2.5">
            เส้นทางข้อมูลในระบบของคุณ ({connections.length} เส้นทาง):
          </span>

          {connections.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E5E9E7] p-6 text-center text-xs text-[#6B7773]">
              ยังไม่มีเส้นทางข้อมูล กรุณาเลือกต้นทางและปลายทางด้านบนเพื่อเริ่มเชื่อมต่อ
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              {connections.map(([src, tgt], idx) => (
                <div
                  key={`${src}-${tgt}-${idx}`}
                  className="flex items-center justify-between rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] px-3 py-2 text-xs font-bold shadow-2xs"
                >
                  <div className="flex items-center gap-2 min-w-0 pr-1">
                    <span className="truncate text-[#26332F]">{src}</span>
                    <LuArrowRight className="h-3.5 w-3.5 shrink-0 text-[#26332F]" />
                    <span className="truncate text-[#26332F]">{tgt}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveConnection(idx)}
                    className="shrink-0 p-1 text-[#6B7773] hover:text-rose-700 transition cursor-pointer rounded-lg hover:bg-rose-50"
                    title="ลบเส้นทางนี้"
                  >
                    <LuTrash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ArchitectureBuilderQuestion;

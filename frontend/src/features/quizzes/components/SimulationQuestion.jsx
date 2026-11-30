import { useState, useEffect, useMemo } from "react";
import {
  LuSlidersHorizontal,
  LuPlay,
  LuDroplets,
  LuThermometer,
  LuEye,
  LuActivity,
  LuCheck,
  LuSettings,
  LuSparkles,
  LuRotateCcw,
} from "react-icons/lu";

/**
 * SimulationQuestion Component
 * จำลองการทำงานของระบบ IoT และสร้างกฎเงื่อนไขอัตโนมัติ (Rule & Simulation Builder)
 * รองรับ:
 * - ตัวแปรเซนเซอร์แบบสไลเดอร์และสวิตช์ (Soil Moisture, Temperature, Humidity, Water Level, Presence)
 * - ตัวสร้างกฎอัตโนมัติ (IF [sensor] [operator] [threshold] THEN [actuator])
 * - การทดสอบประมวลผลกฎสด (Live Simulation Evaluation) แสดงสถานะ Actuator ทันที
 * - การส่งคำตอบตามรูปแบบที่ Backend รองรับ
 * ปฏิบัติตาม Jade Design System (#ABD1C6, #26332F, #6B7773, #FAFAFA, #E5E9E7)
 */
function SimulationQuestion({
  question,
  questionIndex,
  currentAnswer,
  onUpdateAnswer,
}) {
  const spec = question.simulation_spec || {};

  // 1. ค่าเริ่มต้นของ Sensor Inputs
  const defaultSensors = useMemo(() => {
    const defaults = {
      soil_moisture: 18,
      temperature: 32,
      humidity: 65,
      water_level: 70,
      presence: true,
    };
    if (Array.isArray(spec.inputs)) {
      spec.inputs.forEach((inp) => {
        if (inp.name && inp.default !== undefined) {
          defaults[inp.name] = inp.default;
        }
      });
    }
    return defaults;
  }, [spec.inputs]);

  // Sensor state for simulator testbed
  const [sensors, setSensors] = useState(
    currentAnswer?.inputs || defaultSensors
  );

  // 2. Logic Builder State
  const [primarySensor, setPrimarySensor] = useState("soil_moisture");
  const [operator1, setOperator1] = useState("<");
  const [threshold1, setThreshold1] = useState(30);

  const [useSecondaryCondition, setUseSecondaryCondition] = useState(false);
  const [logicalOp, setLogicalOp] = useState("AND");
  const [secondarySensor, setSecondarySensor] = useState("water_level");
  const [operator2, setOperator2] = useState(">");
  const [threshold2, setThreshold2] = useState(10);

  const [actuatorAction, setActuatorAction] = useState("Pump ON");
  const [customRuleText, setCustomRuleText] = useState("");
  const [isManualEdit, setIsManualEdit] = useState(false);

  // Initialize from existing answer if present
  useEffect(() => {
    if (currentAnswer?.rule && !customRuleText) {
      setCustomRuleText(currentAnswer.rule);
    }
  }, [currentAnswer]);

  // Compute generated rule string
  const generatedRule = useMemo(() => {
    if (isManualEdit && customRuleText.trim()) {
      return customRuleText.trim();
    }

    let actionFormatted = actuatorAction;
    if (actuatorAction === "Pump ON") actionFormatted = "pump = ON";
    else if (actuatorAction === "Pump OFF") actionFormatted = "pump = OFF";
    else if (actuatorAction === "Light ON") actionFormatted = "light = ON";
    else if (actuatorAction === "Light OFF") actionFormatted = "light = OFF";
    else if (actuatorAction === "Alert") actionFormatted = "alert = ACTIVE";

    let cond = `${primarySensor} ${operator1} ${threshold1}`;
    if (useSecondaryCondition) {
      cond += ` ${logicalOp} ${secondarySensor} ${operator2} ${threshold2}`;
    }

    return `IF ${cond} THEN ${actionFormatted}`;
  }, [
    isManualEdit,
    customRuleText,
    primarySensor,
    operator1,
    threshold1,
    useSecondaryCondition,
    logicalOp,
    secondarySensor,
    operator2,
    threshold2,
    actuatorAction,
  ]);

  // Broadcast answer update to parent
  useEffect(() => {
    const payload = {
      rule: generatedRule,
      inputs: sensors,
      action: actuatorAction,
      primary_sensor: primarySensor,
      threshold: threshold1,
    };
    onUpdateAnswer(payload);
  }, [generatedRule, sensors, actuatorAction, primarySensor, threshold1, onUpdateAnswer]);

  // Evaluates live condition against current simulator sensor values
  const simulatedOutcome = useMemo(() => {
    try {
      const evalCond = (sName, op, thresh) => {
        const val = Number(sensors[sName] ?? 0);
        const t = Number(thresh);
        switch (op) {
          case "<":
            return val < t;
          case ">":
            return val > t;
          case "<=":
            return val <= t;
          case ">=":
            return val >= t;
          case "==":
            return val === t;
          default:
            return false;
        }
      };

      const cond1 = evalCond(primarySensor, operator1, threshold1);
      let conditionMet = cond1;
      if (useSecondaryCondition) {
        const cond2 = evalCond(secondarySensor, operator2, threshold2);
        if (logicalOp === "AND") {
          conditionMet = cond1 && cond2;
        } else {
          conditionMet = cond1 || cond2;
        }
      }

      return {
        triggered: conditionMet,
        actuatorState: conditionMet ? actuatorAction : "Standby / ปกติ",
      };
    } catch {
      return { triggered: false, actuatorState: "Error in logic" };
    }
  }, [
    sensors,
    primarySensor,
    operator1,
    threshold1,
    useSecondaryCondition,
    secondarySensor,
    operator2,
    threshold2,
    logicalOp,
    actuatorAction,
  ]);

  const handleSensorChange = (name, val) => {
    setSensors((prev) => ({
      ...prev,
      [name]: val,
    }));
  };

  const resetToDefaults = () => {
    setSensors(defaultSensors);
    setPrimarySensor("soil_moisture");
    setOperator1("<");
    setThreshold1(30);
    setUseSecondaryCondition(false);
    setActuatorAction("Pump ON");
    setIsManualEdit(false);
    setCustomRuleText("");
  };

  return (
    <div className="space-y-4">
      {/* โจทย์และการตั้งค่าคะแนน */}
      <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E9E7] pb-3 mb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#26332F] text-xs font-bold text-white font-mono">
              {questionIndex + 1}
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#6B7773]">
              การจำลองและตั้งค่าเงื่อนไข IoT (Simulation & Control)
            </span>

            {question.skill && (
              <span className="rounded-md bg-[#26332F] px-2 py-0.5 text-[11px] font-bold text-white font-mono">
                {question.skill}
              </span>
            )}

            <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
              {question.difficulty || "ปานกลาง"}
            </span>
          </div>

          <span className="rounded-md bg-[#ABD1C6]/30 px-2.5 py-1 text-xs font-bold text-[#26332F]">
            {question.points ?? 1} คะแนน
          </span>
        </div>

        {/* บริบทจำลอง */}
        {question.scenario && (
          <div className="rounded-xl border border-[#ABD1C6] bg-[#ABD1C6]/15 p-4 mb-3">
            <div className="flex items-center gap-2 mb-1.5 text-[#26332F]">
              <LuActivity className="h-4 w-4 shrink-0 text-[#26332F]" aria-hidden="true" />
              <h4 className="text-xs font-bold uppercase tracking-wider">
                บริบทการจำลองระบบ (Simulation Scenario)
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
      </div>

      {/* สภาพแวดล้อมจำลอง (Sensor Testbed) */}
      <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2 border-b border-[#E5E9E7] pb-3 mb-4">
          <div className="flex items-center gap-2">
            <LuSlidersHorizontal className="h-4 w-4 text-[#26332F]" aria-hidden="true" />
            <h4 className="text-sm font-bold text-[#26332F]">
              จำลองค่าเซนเซอร์แบบสด (Live Sensor Inputs)
            </h4>
          </div>
          <button
            type="button"
            onClick={resetToDefaults}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B7773] hover:text-[#26332F] transition cursor-pointer"
          >
            <LuRotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>คืนค่าเริ่มต้น</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Soil Moisture */}
          <div className="rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#26332F]">
                <LuDroplets className="h-4 w-4 text-[#26332F]" aria-hidden="true" />
                ความชื้นในดิน (Soil Moisture)
              </span>
              <span className="font-mono text-xs font-bold text-[#26332F] bg-white border border-[#E5E9E7] px-2 py-0.5 rounded-md">
                {sensors.soil_moisture}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={sensors.soil_moisture}
              onChange={(e) =>
                handleSensorChange("soil_moisture", Number(e.target.value))
              }
              className="w-full accent-[#26332F] cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-[#6B7773] mt-1 font-mono">
              <span>0% (แห้งแล้ง)</span>
              <span>50%</span>
              <span>100% (ชุ่มฉ่ำ)</span>
            </div>
          </div>

          {/* Temperature */}
          <div className="rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#26332F]">
                <LuThermometer className="h-4 w-4 text-[#26332F]" aria-hidden="true" />
                อุณหภูมิ (Temperature)
              </span>
              <span className="font-mono text-xs font-bold text-[#26332F] bg-white border border-[#E5E9E7] px-2 py-0.5 rounded-md">
                {sensors.temperature} °C
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="60"
              value={sensors.temperature}
              onChange={(e) =>
                handleSensorChange("temperature", Number(e.target.value))
              }
              className="w-full accent-[#26332F] cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-[#6B7773] mt-1 font-mono">
              <span>0 °C</span>
              <span>30 °C</span>
              <span>60 °C (ร้อนจัด)</span>
            </div>
          </div>

          {/* Water Level */}
          <div className="rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#26332F]">
                <LuDroplets className="h-4 w-4 text-[#26332F]" aria-hidden="true" />
                ระดับน้ำในถัง (Water Level)
              </span>
              <span className="font-mono text-xs font-bold text-[#26332F] bg-white border border-[#E5E9E7] px-2 py-0.5 rounded-md">
                {sensors.water_level}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={sensors.water_level}
              onChange={(e) =>
                handleSensorChange("water_level", Number(e.target.value))
              }
              className="w-full accent-[#26332F] cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-[#6B7773] mt-1 font-mono">
              <span>0% (น้ำแห้ง)</span>
              <span>50%</span>
              <span>100% (น้ำเต็ม)</span>
            </div>
          </div>

          {/* Presence */}
          <div className="rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-3.5 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#26332F]">
                <LuEye className="h-4 w-4 text-[#26332F]" aria-hidden="true" />
                เซนเซอร์ตรวจจับคน (Presence)
              </span>
              <span
                className={`font-mono text-xs font-bold px-2 py-0.5 rounded-md border ${
                  sensors.presence
                    ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                    : "bg-gray-100 border-gray-300 text-gray-600"
                }`}
              >
                {sensors.presence ? "ตรวจพบ (True)" : "ไม่พบ (False)"}
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                handleSensorChange("presence", !sensors.presence)
              }
              className="mt-3 w-full rounded-lg border border-[#E5E9E7] bg-white py-2 text-xs font-bold text-[#26332F] hover:bg-[#FAFAFA] transition cursor-pointer"
            >
              สลับสถานะคนอยู่ในห้อง
            </button>
          </div>
        </div>
      </div>

      {/* เครื่องมือสร้างกฎอัตโนมัติ (Rule & Automation Builder) */}
      <div className="rounded-2xl border border-[#E5E9E7] bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-[#E5E9E7] pb-3">
          <div className="flex items-center gap-2">
            <LuSettings className="h-4 w-4 text-[#26332F]" aria-hidden="true" />
            <h4 className="text-sm font-bold text-[#26332F]">
              เครื่องมือกำหนดกฎเงื่อนไขอัตโนมัติ (Rule Logic Builder)
            </h4>
          </div>
          <button
            type="button"
            onClick={() => setIsManualEdit((prev) => !prev)}
            className="text-xs font-bold text-[#26332F] underline hover:opacity-80 cursor-pointer"
          >
            {isManualEdit ? "ใช้ตัวช่วยเลือกเงื่อนไข" : "แก้ไขโค้ดกฎด้วยตนเอง"}
          </button>
        </div>

        {!isManualEdit ? (
          <div className="space-y-4">
            {/* Condition 1 */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#6B7773] mb-1">
                  1. เลือกเซนเซอร์ (Input Sensor)
                </label>
                <select
                  value={primarySensor}
                  onChange={(e) => setPrimarySensor(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-2.5 text-xs font-bold text-[#26332F] focus:outline-none focus:ring-2 focus:ring-[#26332F]"
                >
                  <option value="soil_moisture">soil_moisture (ความชื้นดิน)</option>
                  <option value="temperature">temperature (อุณหภูมิ)</option>
                  <option value="water_level">water_level (ระดับน้ำ)</option>
                  <option value="presence">presence (ตรวจจับคน)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#6B7773] mb-1">
                  2. ตัวดำเนินการ (Operator)
                </label>
                <select
                  value={operator1}
                  onChange={(e) => setOperator1(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-2.5 text-xs font-bold text-[#26332F] focus:outline-none focus:ring-2 focus:ring-[#26332F] font-mono"
                >
                  <option value="<">{"< (น้อยกว่า)"}</option>
                  <option value="<=">{"<= (น้อยกว่าหรือเท่ากับ)"}</option>
                  <option value=">">{"> (มากกว่า)"}</option>
                  <option value=">=">{">= (มากกว่าหรือเท่ากับ)"}</option>
                  <option value="==">{"== (เท่ากับ)"}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#6B7773] mb-1">
                  3. ค่าเกณฑ์เป้าหมาย (Threshold)
                </label>
                <input
                  type="number"
                  value={threshold1}
                  onChange={(e) => setThreshold1(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-2.5 text-xs font-bold text-[#26332F] focus:outline-none focus:ring-2 focus:ring-[#26332F] font-mono"
                />
              </div>
            </div>

            {/* Toggle Secondary Condition */}
            <div className="pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useSecondaryCondition}
                  onChange={(e) => setUseSecondaryCondition(e.target.checked)}
                  className="rounded border-[#E5E9E7] accent-[#26332F] h-4 w-4"
                />
                <span className="text-xs font-bold text-[#26332F]">
                  เพิ่มเงื่อนไขความปลอดภัยขั้นที่สอง (Interlock / Secondary Condition)
                </span>
              </label>
            </div>

            {/* Condition 2 (Optional) */}
            {useSecondaryCondition && (
              <div className="rounded-xl border border-[#ABD1C6] bg-[#FAFAFA] p-3.5 space-y-3">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-[#6B7773]">ตัวเชื่อมตรรกะ:</span>
                  <div className="flex gap-2 font-mono">
                    {["AND", "OR"].map((op) => (
                      <button
                        key={op}
                        type="button"
                        onClick={() => setLogicalOp(op)}
                        className={`rounded-lg px-3 py-1 text-xs font-bold transition cursor-pointer ${
                          logicalOp === op
                            ? "bg-[#26332F] text-white"
                            : "bg-white border border-[#E5E9E7] text-[#6B7773]"
                        }`}
                      >
                        {op}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#6B7773] mb-1">
                      เซนเซอร์รอง
                    </label>
                    <select
                      value={secondarySensor}
                      onChange={(e) => setSecondarySensor(e.target.value)}
                      className="w-full rounded-xl border border-[#E5E9E7] bg-white p-2.5 text-xs font-bold text-[#26332F]"
                    >
                      <option value="water_level">water_level (ระดับน้ำ)</option>
                      <option value="soil_moisture">soil_moisture (ความชื้นดิน)</option>
                      <option value="temperature">temperature (อุณหภูมิ)</option>
                      <option value="presence">presence (ตรวจจับคน)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#6B7773] mb-1">
                      ตัวดำเนินการ
                    </label>
                    <select
                      value={operator2}
                      onChange={(e) => setOperator2(e.target.value)}
                      className="w-full rounded-xl border border-[#E5E9E7] bg-white p-2.5 text-xs font-bold text-[#26332F] font-mono"
                    >
                      <option value=">">{"> (มากกว่า)"}</option>
                      <option value=">=">{">= (มากกว่าหรือเท่ากับ)"}</option>
                      <option value="<">{"< (น้อยกว่า)"}</option>
                      <option value="<=">{"<= (น้อยกว่าหรือเท่ากับ)"}</option>
                      <option value="==">{"== (เท่ากับ)"}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#6B7773] mb-1">
                      ค่าเกณฑ์
                    </label>
                    <input
                      type="number"
                      value={threshold2}
                      onChange={(e) => setThreshold2(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#E5E9E7] bg-white p-2.5 text-xs font-bold text-[#26332F] font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Actuator Action */}
            <div>
              <label className="block text-xs font-bold text-[#6B7773] mb-1.5">
                4. การสั่งการเมื่อเงื่อนไขเป็นจริง (THEN Actuator Action)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  "Pump ON",
                  "Pump OFF",
                  "Light ON",
                  "Light OFF",
                  "Alert",
                  "Notification",
                ].map((act) => {
                  const isSelected = actuatorAction === act;
                  return (
                    <button
                      key={act}
                      type="button"
                      onClick={() => setActuatorAction(act)}
                      className={`p-2.5 rounded-xl border text-xs font-bold transition cursor-pointer text-center ${
                        isSelected
                          ? "border-[#26332F] bg-[#ABD1C6]/30 text-[#26332F] ring-1 ring-[#26332F]"
                          : "border-[#E5E9E7] bg-[#FAFAFA] text-[#6B7773] hover:border-[#ABD1C6]"
                      }`}
                    >
                      {act}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div>
            <label className="block text-xs font-bold text-[#6B7773] mb-1.5">
              พิมพ์กฎเงื่อนไขโดยตรง (เช่น IF soil_moisture &lt; 30 THEN pump = ON)
            </label>
            <input
              type="text"
              value={customRuleText}
              onChange={(e) => setCustomRuleText(e.target.value)}
              placeholder="IF soil_moisture < 30 THEN pump = ON"
              className="w-full rounded-xl border border-[#E5E9E7] bg-[#FAFAFA] p-3 text-sm font-bold font-mono text-[#26332F] focus:outline-none focus:ring-2 focus:ring-[#26332F]"
            />
          </div>
        )}

        {/* กฎที่สร้างขึ้น (Generated Rule Preview) */}
        <div className="rounded-xl border border-[#ABD1C6] bg-[#ABD1C6]/15 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B7773] block mb-1">
              กฎเงื่อนไขที่จะส่งบันทึก (Rule Payload to Submit):
            </span>
            <code className="text-sm font-black font-mono text-[#26332F]">
              {generatedRule}
            </code>
          </div>

          <div className="shrink-0 flex items-center gap-2">
            <span className="text-xs font-bold text-[#6B7773]">สถานะผลลัพธ์จำลอง:</span>
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                simulatedOutcome.triggered
                  ? "bg-emerald-100 border border-emerald-300 text-emerald-800"
                  : "bg-gray-100 border border-gray-300 text-gray-700"
              }`}
            >
              {simulatedOutcome.triggered ? (
                <LuCheck className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <LuPlay className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{simulatedOutcome.actuatorState}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SimulationQuestion;

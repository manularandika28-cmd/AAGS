import React, { useRef, useState } from "react";
import { Bluetooth, LoaderCircle, RefreshCw } from "lucide-react";
import Sidenavbar from "../../components/Sidenavbar";
import Topnavbar from "../../components/Topnavbar";
import { useAuth } from '../../context/AuthContext';

// Must match the UUIDs in the ESP32 sketch.
const SERVICE_UUID = "7a1e0001-5b1c-4c7e-9a2d-3f6b8c1d2e10";
const COMMAND_UUID = "7a1e0002-5b1c-4c7e-9a2d-3f6b8c1d2e10";
const REPLY_UUID = "7a1e0003-5b1c-4c7e-9a2d-3f6b8c1d2e10";

const inputClass =
    "w-full h-11 px-3 border border-[#D0D5DD] rounded-lg text-sm outline-none focus:ring-2 focus:ring-[#00427C]/20";

const ScannerSetup = () => {
    const link = useRef(null);

    const [connected, setConnected] = useState(false);
    const [busy, setBusy] = useState("");
    const [message, setMessage] = useState("");
    const [status, setStatus] = useState(null);
    const [networks, setNetworks] = useState([]);
    const [pin, setPin] = useState("");
    const [ssid, setSsid] = useState("");
    const [password, setPassword] = useState("");
    const [apiKey, setApiKey] = useState("");

    // Send one command and wait for the matching reply.
    const send = async (command) => {
        const id = Math.floor(Math.random() * 1e9);
        const { command: writer, reply } = link.current;

        await writer.writeValueWithResponse(
            new TextEncoder().encode(JSON.stringify({ ...command, id, pin }))
        );

        for (let attempt = 0; attempt < 90; attempt++) {
            await new Promise((resolve) => setTimeout(resolve, 500));

            const text = new TextDecoder().decode(await reply.readValue());
            const data = JSON.parse(text || "{}");

            if (data.id === id) {
                if ("connected" in data) setStatus(data);
                if (data.error) throw new Error(data.error);
                return data;
            }
        }

        throw new Error("The scanner did not reply.");
    };

    const run = async (label, action) => {
        setBusy(label);
        setMessage("");

        try {
            await action();
        } catch (error) {
            if (error.name !== "NotFoundError") setMessage(error.message);
        } finally {
            setBusy("");
        }
    };

    const connect = () =>
        run("Connecting...", async () => {
            if (!navigator.bluetooth) {
                throw new Error("Use Chrome or Edge, opened on localhost or HTTPS.");
            }

            const device = await navigator.bluetooth.requestDevice({
                filters: [{ services: [SERVICE_UUID] }],
            });

            device.addEventListener("gattserverdisconnected", () =>
                setConnected(false)
            );

            const server = await device.gatt.connect();
            const service = await server.getPrimaryService(SERVICE_UUID);

            link.current = {
                command: await service.getCharacteristic(COMMAND_UUID),
                reply: await service.getCharacteristic(REPLY_UUID),
            };

            setConnected(true);
        });

    const findNetworks = () =>
        run("Searching Wi-Fi...", async () => {
            const data = await send({ cmd: "scan" });
            setNetworks(data.networks || []);
        });

    const save = (event) => {
        event.preventDefault();

        run("Saving. This can take 40 seconds...", async () => {
            await send({ cmd: "save", ssid: ssid.trim(), password, apiKey: apiKey.trim() });
            setPassword("");
            setApiKey("");
            setMessage("Saved.");
        });
    };

    return (
        
        <section className="bg-white border border-[#D0D5DD] rounded-2xl shadow-sm p-6 mb-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-lg font-bold text-[#071B38]">Scanner Wi-Fi setup</h2>
                    <p className="text-sm text-[#667085] mt-1">
                        Only needed for a new network. Switch the scanner off and on, then connect within 3 minutes.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={connect}
                    disabled={Boolean(busy) || connected}
                    className="h-11 px-5 rounded-lg bg-[#00427C] text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-50"
                >
                    <Bluetooth size={17} />
                    {connected ? "Scanner connected" : "Connect scanner"}
                </button>
            </div>

            {connected && (
                <form onSubmit={save} className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="text-xs font-semibold text-[#475467]">
                        Device PIN
                        <input
                            type="password"
                            inputMode="numeric"
                            required
                            value={pin}
                            onChange={(e) => setPin(e.target.value)}
                            className={`${inputClass} mt-1`}
                        />
                    </label>

                    <label className="text-xs font-semibold text-[#475467]">
                        Wi-Fi name
                        <div className="flex gap-2 mt-1">
                            <input
                                list="scanner-networks"
                                value={ssid}
                                onChange={(e) => setSsid(e.target.value)}
                                className={inputClass}
                            />
                            <button
                                type="button"
                                onClick={findNetworks}
                                disabled={!pin || Boolean(busy)}
                                title="Search for Wi-Fi networks"
                                className="h-11 px-3 rounded-lg border border-[#D0D5DD] disabled:opacity-50"
                            >
                                <RefreshCw size={16} />
                            </button>
                        </div>
                        <datalist id="scanner-networks">
                            {networks.map((name) => (
                                <option key={name} value={name} />
                            ))}
                        </datalist>
                    </label>

                    <label className="text-xs font-semibold text-[#475467]">
                        Wi-Fi password
                        <input
                            type="password"
                            autoComplete="new-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className={`${inputClass} mt-1`}
                        />
                    </label>

                    <label className="text-xs font-semibold text-[#475467]">
                        API key (leave blank to keep the current one)
                        <input
                            type="password"
                            autoComplete="new-password"
                            value={apiKey}
                            onChange={(e) => setApiKey(e.target.value)}
                            className={`${inputClass} mt-1`}
                        />
                    </label>

                    <button
                        type="submit"
                        disabled={Boolean(busy)}
                        className="md:col-span-2 h-11 rounded-lg bg-[#12B76A] text-white text-sm font-semibold disabled:opacity-50"
                    >
                        Save to scanner
                    </button>
                </form>
            )}

            {busy && (
                <p className="mt-4 text-sm text-[#00427C] flex items-center gap-2">
                    <LoaderCircle size={16} className="animate-spin" />
                    {busy}
                </p>
            )}

            {message && (
                <p role="status" className="mt-4 text-sm font-semibold text-[#344054]">
                    {message}
                </p>
            )}

            {status && (
                <p className="mt-3 text-sm text-[#475467]">
                    Wi-Fi: {status.connected ? status.ssid : "not connected"} · Server:{" "}
                    {status.server ? "found" : "not found yet"} · API key:{" "}
                    {status.apiKeySet ? "set" : "missing"}
                </p>
            )}
        </section>
        
    );
};

export default ScannerSetup;
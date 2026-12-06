use serde::Serialize;
use std::time::Duration;
use tauri::State;

use crate::host_commands::DbState;
use crate::ssh::exec_on_host;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorStats {
    pub cpu: f64,
    pub mem_used: f64,
    pub mem_total: f64,
    pub mem_percent: f64,
    pub mem_cache: f64,
    pub mem_buffers: f64,
    pub mem_available: f64,
    pub load1: f64,
    pub load5: f64,
    pub load15: f64,
    pub disk_used: f64,
    pub disk_total: f64,
    pub disk_percent: f64,
    pub net_rx: f64,
    pub net_tx: f64,
    pub uptime: String,
    pub kernel: String,
    pub cpu_model: String,
    pub cores: u32,
    pub os_name: String,
}

fn format_uptime(raw: &str) -> String {
    let secs = raw
        .split_whitespace()
        .next()
        .and_then(|value| value.parse::<f64>().ok())
        .unwrap_or(0.0)
        .max(0.0) as u64;
    if secs == 0 {
        return "—".into();
    }
    let days = secs / 86400;
    let hours = (secs % 86400) / 3600;
    let minutes = (secs % 3600) / 60;
    if days > 0 {
        format!("{} 天 {} 小时", days, hours)
    } else if hours > 0 {
        format!("{} 小时 {} 分钟", hours, minutes)
    } else {
        format!("{} 分钟", minutes.max(1))
    }
}

fn cpu_pair(text: &str) -> Option<(f64, f64)> {
    let mut totals = Vec::new();
    for line in text.lines().filter(|line| line.starts_with("cpu ")) {
        let values: Vec<f64> = line
            .split_whitespace()
            .skip(1)
            .filter_map(|value| value.parse().ok())
            .collect();
        if values.len() < 4 {
            return None;
        }
        let total: f64 = values.iter().sum();
        let idle = values[3] + values.get(4).copied().unwrap_or(0.0);
        totals.push((total, idle));
    }
    if totals.len() < 2 {
        return None;
    }
    let total = totals[1].0 - totals[0].0;
    let idle = totals[1].1 - totals[0].1;
    if total <= 0.0 {
        return Some((0.0, 0.0));
    }
    Some(((total - idle) / total * 100.0, total))
}

#[tauri::command]
pub async fn monitor_stats(
    db_state: State<'_, DbState>,
    host_id: String,
) -> Result<MonitorStats, String> {
    let command = r#"sh -c '
printf "__CPU__\n"; head -1 /proc/stat; sleep 0.15; head -1 /proc/stat;
printf "__MEM__\n"; cat /proc/meminfo;
printf "__LOAD__\n"; cat /proc/loadavg;
printf "__DISK__\n"; df -Pk / | tail -1;
printf "__NET__\n"; cat /proc/net/dev;
printf "__INFO__\n"; uname -sr; nproc; grep -m1 PRETTY_NAME /etc/os-release; cat /proc/uptime; grep -m1 "model name" /proc/cpuinfo
'"#;
    let output = exec_on_host(&db_state, &host_id, command, Duration::from_secs(12)).await?;
    let section = |name: &str| -> &str {
        let marker = format!("__{}__", name);
        output
            .split(&marker)
            .nth(1)
            .unwrap_or("")
            .split("\n__")
            .next()
            .unwrap_or("")
            .trim()
    };

    let (cpu, _) = cpu_pair(section("CPU")).unwrap_or((0.0, 0.0));
    let mut mem_total = 0.0;
    let mut mem_available = 0.0;
    let mut mem_buffers = 0.0;
    let mut mem_cached = 0.0;
    let mut mem_sreclaim = 0.0;
    let mut mem_shmem = 0.0;
    for line in section("MEM").lines() {
        let value = line
            .split_whitespace()
            .nth(1)
            .and_then(|v| v.parse::<f64>().ok())
            .unwrap_or(0.0)
            / 1048576.0;
        if line.starts_with("MemTotal:") {
            mem_total = value;
        }
        if line.starts_with("MemAvailable:") {
            mem_available = value;
        }
        if line.starts_with("Buffers:") {
            mem_buffers = value;
        }
        if line.starts_with("Cached:") {
            mem_cached = value;
        }
        if line.starts_with("SReclaimable:") {
            mem_sreclaim = value;
        }
        if line.starts_with("Shmem:") {
            mem_shmem = value;
        }
    }
    let mem_used = (mem_total - mem_available).max(0.0);
    let mem_cache = (mem_cached + mem_sreclaim - mem_shmem).max(0.0);
    let mem_percent = if mem_total > 0.0 {
        mem_used / mem_total * 100.0
    } else {
        0.0
    };

    let loads: Vec<f64> = section("LOAD")
        .split_whitespace()
        .take(3)
        .filter_map(|v| v.parse().ok())
        .collect();
    let load1 = loads.first().copied().unwrap_or(0.0);
    let load5 = loads.get(1).copied().unwrap_or(0.0);
    let load15 = loads.get(2).copied().unwrap_or(0.0);

    let disk: Vec<&str> = section("DISK").split_whitespace().collect();
    let disk_total = disk
        .get(1)
        .and_then(|v| v.parse::<f64>().ok())
        .unwrap_or(0.0)
        / 1048576.0;
    let disk_used = disk
        .get(2)
        .and_then(|v| v.parse::<f64>().ok())
        .unwrap_or(0.0)
        / 1048576.0;
    let disk_percent = if disk_total > 0.0 {
        disk_used / disk_total * 100.0
    } else {
        0.0
    };

    let mut net_rx = 0.0;
    let mut net_tx = 0.0;
    for line in section("NET").lines() {
        if let Some((name, rest)) = line.split_once(':') {
            if name.trim() == "lo" {
                continue;
            }
            let values: Vec<f64> = rest
                .split_whitespace()
                .filter_map(|v| v.parse().ok())
                .collect();
            net_rx += values.first().copied().unwrap_or(0.0);
            net_tx += values.get(8).copied().unwrap_or(0.0);
        }
    }

    let info: Vec<&str> = section("INFO").lines().collect();
    let kernel = info.first().unwrap_or(&"").trim().to_string();
    let cores = info.get(1).and_then(|v| v.trim().parse().ok()).unwrap_or(0);
    let os_name = info
        .get(2)
        .and_then(|line| line.split_once('='))
        .map(|(_, v)| v.trim().trim_matches('"').to_string())
        .unwrap_or_default();
    let uptime = format_uptime(info.get(3).unwrap_or(&""));
    let cpu_model = info
        .get(4)
        .and_then(|line| line.split_once(':'))
        .map(|(_, v)| v.trim().to_string())
        .unwrap_or_default();

    Ok(MonitorStats {
        cpu: (cpu * 10.0).round() / 10.0,
        mem_used: (mem_used * 100.0).round() / 100.0,
        mem_total: (mem_total * 100.0).round() / 100.0,
        mem_percent: (mem_percent * 10.0).round() / 10.0,
        mem_cache: (mem_cache * 100.0).round() / 100.0,
        mem_buffers: (mem_buffers * 100.0).round() / 100.0,
        mem_available: (mem_available * 100.0).round() / 100.0,
        load1,
        load5,
        load15,
        disk_used: (disk_used * 100.0).round() / 100.0,
        disk_total: (disk_total * 100.0).round() / 100.0,
        disk_percent: (disk_percent * 10.0).round() / 10.0,
        net_rx: (net_rx / 1073741824.0 * 100.0).round() / 100.0,
        net_tx: (net_tx / 1073741824.0 * 100.0).round() / 100.0,
        uptime,
        kernel,
        cpu_model,
        cores,
        os_name,
    })
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessItem {
    pub pid: u32,
    pub user: String,
    pub stat: String,
    pub cpu: f64,
    pub mem: f64,
    pub command: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InterfaceItem {
    pub name: String,
    pub address: String,
    pub rx: f64,
    pub tx: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ListenPort {
    pub port: u16,
    pub process: String,
    pub connections: u32,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NetworkInfo {
    pub interfaces: Vec<InterfaceItem>,
    pub ports: Vec<ListenPort>,
}

fn parse_processes(text: &str) -> Vec<ProcessItem> {
    let mut out = Vec::new();
    for line in text.lines().take(60) {
        let mut fields = line.split_whitespace();
        let Some(pid) = fields.next().and_then(|v| v.parse::<u32>().ok()) else {
            continue;
        };
        let user = fields.next().unwrap_or("").to_string();
        let stat = fields.next().unwrap_or("").to_string();
        let cpu = fields.next().and_then(|v| v.parse().ok()).unwrap_or(0.0);
        let mem = fields.next().and_then(|v| v.parse().ok()).unwrap_or(0.0);
        let command = fields.collect::<Vec<_>>().join(" ");
        if command.is_empty() {
            continue;
        }
        out.push(ProcessItem {
            pid,
            user,
            stat,
            cpu,
            mem,
            command,
        });
    }
    out
}

fn parse_network(text: &str) -> NetworkInfo {
    let mut interfaces: Vec<InterfaceItem> = Vec::new();
    let mut dev: std::collections::HashMap<String, (f64, f64)> = std::collections::HashMap::new();
    let mut section = "";
    for line in text.lines() {
        let line = line.trim();
        if line == "__IF__" || line == "__DEV__" || line == "__PORT__" {
            section = line;
            continue;
        }
        if section == "__IF__" {
            let Some((_head, rest)) = line.split_once(':') else {
                continue;
            };
            let name = rest.split_whitespace().next().unwrap_or("").to_string();
            let address = rest
                .split_whitespace()
                .zip(rest.split_whitespace().skip(1))
                .find(|(a, _)| *a == "inet")
                .map(|(_, v)| v.to_string())
                .unwrap_or_default();
            if !name.is_empty() {
                interfaces.push(InterfaceItem {
                    name,
                    address,
                    rx: 0.0,
                    tx: 0.0,
                });
            }
        } else if section == "__DEV__" {
            if !line.contains(':') {
                continue;
            }
            let (name, values) = line.split_once(':').unwrap();
            let nums: Vec<f64> = values
                .split_whitespace()
                .filter_map(|v| v.parse().ok())
                .collect();
            let rx = nums.first().copied().unwrap_or(0.0);
            let tx = nums.get(8).copied().unwrap_or(0.0);
            dev.insert(name.trim().to_string(), (rx, tx));
        }
    }
    for item in &mut interfaces {
        if let Some((rx, tx)) = dev.get(&item.name) {
            item.rx = (rx / 1048576.0 * 10.0).round() / 10.0;
            item.tx = (tx / 1048576.0 * 10.0).round() / 10.0;
        }
    }
    let mut ports: Vec<ListenPort> = Vec::new();
    section = "";
    for line in text.lines() {
        let line = line.trim();
        if line == "__PORT__" {
            section = "__PORT__";
            continue;
        }
        if section != "__PORT__" || !line.starts_with("tcp") && !line.starts_with("udp") {
            continue;
        }
        let fields: Vec<&str> = line.split_whitespace().collect();
        let Some(local) = fields.get(4).or_else(|| fields.get(3)) else {
            continue;
        };
        let Some(port) = local.rsplit(':').next().and_then(|v| v.parse::<u16>().ok()) else {
            continue;
        };
        let process = line
            .split("users:((\"")
            .nth(1)
            .and_then(|v| v.split('"').next())
            .unwrap_or("—")
            .to_string();
        if let Some(existing) = ports
            .iter_mut()
            .find(|p| p.port == port && p.process == process)
        {
            existing.connections += 1;
        } else {
            ports.push(ListenPort {
                port,
                process,
                connections: 1,
            });
        }
    }
    ports.sort_by_key(|p| p.port);
    NetworkInfo { interfaces, ports }
}

#[tauri::command]
pub async fn monitor_processes(
    db_state: State<'_, DbState>,
    host_id: String,
) -> Result<Vec<ProcessItem>, String> {
    let text = exec_on_host(
        &db_state,
        &host_id,
        "ps -eo pid=,user=,stat=,pcpu=,pmem=,comm= --sort=-pcpu | head -n 40",
        Duration::from_secs(12),
    )
    .await?;
    Ok(parse_processes(&text))
}

#[tauri::command]
pub async fn monitor_network(
    db_state: State<'_, DbState>,
    host_id: String,
) -> Result<NetworkInfo, String> {
    let text = exec_on_host(
        &db_state,
        &host_id,
        "printf '__IF__\\n'; ip -o -4 addr show 2>/dev/null; printf '__DEV__\\n'; cat /proc/net/dev 2>/dev/null; printf '__PORT__\\n'; ss -H -tulnp 2>/dev/null",
        Duration::from_secs(12),
    )
    .await?;
    Ok(parse_network(&text))
}

#[cfg(test)]
mod tests {
    use super::cpu_pair;
    use super::format_uptime;
    use super::parse_network;
    use super::parse_processes;

    #[test]
    fn parses_process_rows() {
        let rows =
            parse_processes(" 1 root S 0.1 1.2 systemd\n 42 deploy R 12.5 3.4 nginx: worker\n");
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[1].pid, 42);
        assert_eq!(rows[1].command, "nginx: worker");
        assert!((rows[1].cpu - 12.5).abs() < 0.01);
    }

    #[test]
    fn parses_network_rows() {
        let text = "__IF__\n2: eth0    inet 10.0.0.5/24 brd 10.0.0.255 scope global eth0\n__DEV__\n  eth0: 1048576 0 0 0 0 0 0 0 2097152 0 0 0 0 0 0 0\n__PORT__\ntcp LISTEN 0 4096 0.0.0.0:22 0.0.0.0:* users:((\"sshd\",pid=1,fd=3))\n";
        let net = parse_network(text);
        assert_eq!(net.interfaces.len(), 1);
        assert_eq!(net.interfaces[0].name, "eth0");
        assert_eq!(net.interfaces[0].address, "10.0.0.5/24");
        assert_eq!(net.interfaces[0].rx, 1.0);
        assert_eq!(net.ports.len(), 1);
        assert_eq!(net.ports[0].port, 22);
        assert_eq!(net.ports[0].process, "sshd");
    }

    #[test]
    fn computes_cpu_from_two_samples() {
        let text = "cpu  100 0 100 800 0 0 0 0\ncpu  200 0 200 1400 0 0 0 0";
        let (percent, total) = cpu_pair(text).unwrap();
        assert_eq!(total, 800.0);
        assert!((percent - 25.0).abs() < 0.01);
    }

    #[test]
    fn formats_uptime_in_chinese_units() {
        assert_eq!(format_uptime("172800.00 100.0"), "2 天 0 小时");
        assert_eq!(format_uptime("9000.00 100.0"), "2 小时 30 分钟");
        assert_eq!(format_uptime("0.00 0.0"), "—");
    }
}

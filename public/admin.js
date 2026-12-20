(() => {
  const $ = id => document.getElementById(id);
  let token = null, page = 1, total = 0, query = "";
  async function request(path, options = {}) {
    const response = await fetch("/api" + path, {
      ...options,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}), ...(options.headers || {}) },
      cache: "no-store"
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Request failed.");
    return data;
  }
  function element(tag, value) { const node = document.createElement(tag); node.textContent = value == null ? "" : String(value); return node; }
  $("login-form").addEventListener("submit", async event => {
    event.preventDefault(); $("login-status").textContent = "Signing in…";
    try {
      const result = await fetch("/api/auth/login", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({username:$("username").value.trim(),password:$("password").value}), cache:"no-store" });
      const data = await result.json().catch(()=>({}));
      if (!result.ok) throw new Error(data.error || "Sign in failed.");
      token = data.token;
      await loadDashboard();
      $("login-panel").classList.add("hidden"); $("dashboard").classList.remove("hidden");
      $("password").value = ""; $("login-status").textContent = "";
    } catch (error) { token = null; $("login-status").textContent = error.message; }
  });

  function renderMetrics(containerId, pairs) {
    $(containerId).replaceChildren(...pairs.map(([label,value])=>{
      const card=element("div"); card.className="metric";
      card.append(element("small",label),element("strong",value)); return card;
    }));
  }
  function renderTable(containerId, headers, rows, emptyText) {
    const table=element("table"), head=element("tr");
    headers.forEach(value=>head.append(element("th",value))); table.append(head);
    if (!rows.length) { const tr=element("tr"), td=element("td",emptyText); td.colSpan=headers.length; tr.append(td); table.append(tr); }
    rows.forEach(values=>{const tr=element("tr");values.forEach(value=>tr.append(element("td",value)));table.append(tr);});
    $(containerId).replaceChildren(table);
  }
  function renderBars(containerId, rows, labelKey, valueKey) {
    const max=Math.max(1,...rows.map(row=>Number(row[valueKey])||0));
    const nodes=rows.map(row=>{
      const line=element("div"); line.className="bar-row";
      line.append(element("span",row[labelKey]));
      const track=element("div"); track.className="bar-track";
      const fill=element("div"); fill.className="bar-fill";
      fill.style.width=Math.max(0,Math.min(100,(Number(row[valueKey])||0)/max*100))+"%";
      track.append(fill); line.append(track,element("strong",Number(row[valueKey]).toLocaleString())); return line;
    });
    if (!nodes.length) nodes.push(element("p","No registrations in this period."));
    $(containerId).replaceChildren(...nodes);
  }
  function formatBytes(value) {
    const bytes=Number(value)||0; if(bytes<1024)return bytes+" B";
    const units=["KB","MB","GB"]; let amount=bytes/1024,index=0;
    while(amount>=1024&&index<units.length-1){amount/=1024;index+=1;}
    return amount.toFixed(1)+" "+units[index];
  }
  function formatDuration(seconds) {
    let remaining=Math.max(0,Math.floor(Number(seconds)||0));
    const days=Math.floor(remaining/86400);remaining%=86400;
    const hours=Math.floor(remaining/3600);remaining%=3600;
    const minutes=Math.floor(remaining/60);remaining%=60;
    return [days?days+"d":null,hours?hours+"h":null,minutes?minutes+"m":null,remaining+"s"].filter(Boolean).join(" ");
  }
  async function loadAdvancedAnalytics() {
    const days=$("analytics-days").value;
    const results=await Promise.allSettled([
      request("/admin/analytics/growth?days="+days),
      request("/admin/analytics/engagement?days="+days),
      request("/admin/analytics/operations")
    ]);
    const [growthResult,engagementResult,operationsResult]=results;
    if(growthResult.status==="fulfilled"){
      const data=growthResult.value, summary=data.organizationSummary;
      renderMetrics("growth-metrics",[
        ["Organizations represented",summary.organizations],
        ["Departments represented",summary.departments],
        ["Profiles with organization",summary.profilesWithOrganization],
        ["New accounts in period",data.signups.reduce((sum,row)=>sum+Number(row.users),0)],
        ["Groups created in period",data.groups.reduce((sum,row)=>sum+Number(row.groups),0)],
        ["New group memberships",data.memberships.reduce((sum,row)=>sum+Number(row.memberships),0)]
      ]);
      renderBars("growth-signups",data.signups,"day","users");
      const groupDays=new Map();
      data.groups.forEach(row=>groupDays.set(row.day,{day:row.day,groups:row.groups,memberships:0}));
      data.memberships.forEach(row=>{const item=groupDays.get(row.day)||{day:row.day,groups:0,memberships:0};item.memberships=row.memberships;groupDays.set(row.day,item);});
      renderTable("growth-groups",["Date","Groups created","Member joins"],Array.from(groupDays.values()).sort((a,b)=>a.day.localeCompare(b.day)).map(row=>[row.day,row.groups,row.memberships]),"No group growth recorded in this period.");
      renderTable("growth-organizations",["Organization","Accounts"],data.topOrganizations.map(row=>[row.organization,row.members]),"No organization names have been provided in profiles.");
    } else $("growth-metrics").textContent="Growth analytics unavailable: "+growthResult.reason.message;
    if(engagementResult.status==="fulfilled"){
      const data=engagementResult.value;
      renderMetrics("engagement-metrics",[
        ["Daily active users (24h)",data.active.dau],
        ["Weekly active users (7d)",data.active.wau],
        ["Monthly active users (30d)",data.active.mau],
        ["Returning users (last 7d)",data.retention.returningUsers],
        ["Previous-week active users",data.retention.previousActive]
      ]);
      $("retention-summary").textContent=data.retention.previousActive
        ? Math.round(data.retention.returningUsers/data.retention.previousActive*100)+"% of accounts active in the previous 7-day period returned in the latest 7 days."
        : "No previous-week activity is available yet to calculate a return rate.";
      renderTable("engagement-daily",["Date","Active accounts","Direct messages","Group messages","Channel messages","Posts"],
        data.daily.map(row=>[row.day,row.activeUsers,row.directMessages,row.groupMessages,row.channelMessages,row.posts]),
        "No engagement events recorded in this period.");
    } else $("engagement-metrics").textContent="Engagement analytics unavailable: "+engagementResult.reason.message;
    if(operationsResult.status==="fulfilled"){
      const data=operationsResult.value, runtime=data.runtime, http=runtime.http, memory=runtime.process.memory;
      renderMetrics("operations-metrics",[
        ["Process uptime",formatDuration(runtime.process.uptimeSeconds)],
        ["Memory in use (RSS)",formatBytes(memory.rssBytes)],
        ["Heap used",formatBytes(memory.heapUsedBytes)],
        ["API requests since restart",http.totalRequests.toLocaleString()],
        ["Server errors (5xx)",http.failedRequests.toLocaleString()],
        ["Average API latency",http.averageLatencyMs.toFixed(1)+" ms"],
        ["API latency · p95 sample",http.p95LatencyMs.toFixed(1)+" ms"],
        ["Event-loop delay · p95",runtime.eventLoop.p95Ms.toFixed(1)+" ms"],
        ["Realtime socket connections",runtime.realtime.socketConnections],
        ["Online accounts",runtime.realtime.onlineUsers]
      ]);
      $("operations-note").textContent=data.note+" Snapshot: "+new Date(runtime.sampledAt).toLocaleString()+".";
      renderTable("operations-details",["Component","Value"],[
        ["Node.js",runtime.process.nodeVersion],
        ["Platform",runtime.process.platform],
        ["HTTP methods sampled",Object.entries(http.requestsByMethod).map(([method,count])=>method+": "+count).join(" · ")||"No samples yet"],
        ["HTTP latency sample size",http.sampledRequests],
        ["SQLite main database (approx.)",formatBytes(data.database.approximateMainFileBytes)],
        ["SQLite page count × page size",data.database.pageCount+" × "+formatBytes(data.database.pageSize)]
      ],"No operational details.");
    } else $("operations-metrics").textContent="Operational metrics unavailable: "+operationsResult.reason.message;
  }

  async function loadBackups() {
    const status = $("backup-status");
    status.textContent = "Checking backup configuration…";
    $("create-backup").disabled = true;
    try {
      const config = await request("/admin/backups/status");
      if (!config.enabled) {
        status.textContent = "Off-site backups are not enabled. Create a dedicated private Supabase bucket and set SUPABASE_BACKUP_BUCKET in Render before use.";
        $("backup-history").replaceChildren();
        return;
      }
      const data = await request("/admin/backups?limit=40");
      const table = element("table"), head = element("tr");
      ["Backup artifact", "Last updated", "Size"].forEach(value => head.append(element("th", value)));
      table.append(head);
      data.backups.forEach(item => {
        const row = element("tr");
        row.append(element("td", item.name));
        row.append(element("td", item.updatedAt ? new Date(item.updatedAt).toLocaleString() : "—"));
        row.append(element("td", item.sizeBytes ? formatBytes(item.sizeBytes) : "—"));
        table.append(row);
      });
      $("backup-history").replaceChildren(table);
      status.textContent = data.backups.length + " backup artifact(s) in the configured private bucket.";
      $("create-backup").disabled = false;
    } catch (error) {
      status.textContent = error.message;
      $("backup-history").replaceChildren();
    }
  }
  $("create-backup").addEventListener("click", async () => {
    const button = $("create-backup");
    button.disabled = true;
    $("backup-status").textContent = "Creating and verifying a consistent database snapshot…";
    try {
      const result = await request("/admin/backups", { method: "POST", body: "{}" });
      const backup = result.backup;
      $("backup-status").textContent = "Backup verified and uploaded. SHA-256: " + backup.sha256 + " · " + backup.tableCount + " tables · " + backup.totalRows + " rows.";
      await loadBackups();
    } catch (error) {
      $("backup-status").textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
  $("refresh-backups").addEventListener("click", () => loadBackups());
  async function loadDashboard() {
    const [overview] = await Promise.all([request("/admin/overview")]);
    const labels = [["Total users",overview.counts.users],["Administrators",overview.counts.administrators],["Groups",overview.counts.groups],["Direct messages",overview.counts.directMessages],["Group messages",overview.counts.groupMessages],["New users · 7 days",overview.counts.newUsers7d],["Direct messages · 7 days",overview.counts.directMessages7d],["Group messages · 7 days",overview.counts.groupMessages7d]];
    $("metrics").replaceChildren(...labels.map(([label,value])=>{const card=element("div");card.className="metric";card.append(element("span",label),element("strong",Number(value).toLocaleString()));return card;}));
    const table=element("table"), head=element("tr"); ["Date","Direct messages","Group messages"].forEach(v=>head.append(element("th",v))); table.append(head);
    overview.daily.forEach(row=>{const tr=element("tr");[row.day,row.directMessages,row.groupMessages].forEach(v=>tr.append(element("td",v)));table.append(tr);});
    $("daily").replaceChildren(table);
    await Promise.all([loadUsers(),loadAudit(),loadReports()]);
    await loadBackups();
    await loadAdvancedAnalytics();
  }
  async function loadUsers() {
    $("users-status").textContent="Loading users…";
    try {
      const data=await request("/admin/users?q="+encodeURIComponent(query)+"&page="+page); total=data.total;
      const body=$("users"); body.replaceChildren();
      data.users.forEach(user=>{
        const tr=element("tr"); [user.id,user.username,new Date(user.createdAt+"Z").toLocaleDateString()].forEach(v=>tr.append(element("td",v)));
        const roleCell=element("td"), select=element("select");
        [["member","Member"],["admin","Administrator"]].forEach(([v,label])=>{const opt=element("option",label);opt.value=v;select.append(opt);});
        select.value=user.role; if(user.id===Number.NaN) select.disabled=true; roleCell.append(select);tr.append(roleCell);
        const actionCell=element("td"), button=element("button","Save");button.className="secondary";
        button.addEventListener("click",async()=>{button.disabled=true;try{await request("/admin/users/"+user.id+"/role",{method:"PATCH",body:JSON.stringify({role:select.value})});$("users-status").textContent="Role updated.";await Promise.all([loadUsers(),loadAudit()]);}catch(error){$("users-status").textContent=error.message;}finally{button.disabled=false;}});
        actionCell.append(button);tr.append(actionCell);body.append(tr);
      });
      $("users-status").textContent=data.total+" account(s)"; $("page-label").textContent="Page "+data.page+" · "+data.total+" users";
      $("previous").disabled=page<=1; $("next").disabled=page*data.pageSize>=data.total;
    } catch(error){$("users-status").textContent=error.message;throw error;}
  }
  async function loadReports() {
    $("reports-status").textContent = "Loading reports…";
    try {
      const status = $("report-filter").value;
      const data = await request("/admin/reports?status=" + encodeURIComponent(status));
      const container = $("reports");
      container.replaceChildren();
      if (!data.reports.length) {
        container.textContent = "No reports in this view.";
        $("reports-status").textContent = "0 reports";
        return;
      }
      data.reports.forEach(report => {
        const card = element("article");
        card.className = "panel";
        card.style.margin = "10px 0";
        const heading = element("strong", "#" + report.id + " · " + report.reason.replaceAll("_", " ") + " · " + report.status);
        const meta = element("p", "Reported account: " + (report.targetUsername || "Unavailable") + " · Reporter: " + (report.reporterUsername || "Deleted account") + " · " + new Date(report.createdAt + "Z").toLocaleString());
        const details = element("p", report.details || "No additional details supplied.");
        card.append(heading, meta, details);
        if (report.messageId) {
          card.append(element("p", "Reported message #" + report.messageId + ": " + (report.messageBody || "Message unavailable or deleted")));
        }
        const actions = element("div");
        actions.className = "row";
        [["in_review","Mark in review"],["resolved","Resolve"],["dismissed","Dismiss"]].forEach(([statusValue,label]) => {
          if (report.status === statusValue) return;
          const button = element("button", label);
          button.type = "button";
          button.className = "secondary";
          button.addEventListener("click", async () => {
            button.disabled = true;
            try {
              await request("/admin/reports/" + report.id + "/status", {
                method: "PATCH", body: JSON.stringify({ status: statusValue })
              });
              $("reports-status").textContent = "Report #" + report.id + " updated.";
              await Promise.all([loadReports(),loadAudit()]);
            } catch (error) {
              $("reports-status").textContent = error.message;
              button.disabled = false;
            }
          });
          actions.append(button);
        });
        card.append(actions);
        container.append(card);
      });
      $("reports-status").textContent = data.reports.length + " report(s)";
    } catch (error) {
      $("reports-status").textContent = error.message;
    }
  }

  async function loadAudit() {
    const data=await request("/admin/audit"); const table=element("table"), head=element("tr");
    ["When","Administrator","Action","Target"].forEach(v=>head.append(element("th",v)));table.append(head);
    data.events.forEach(item=>{const tr=element("tr");[new Date(item.createdAt+"Z").toLocaleString(),item.actorUsername,item.action,item.targetUsername||"Deleted account"].forEach(v=>tr.append(element("td",v)));table.append(tr);});
    $("audit").replaceChildren(table);
  }
  $("report-filter").addEventListener("change", () => loadReports());
  $("refresh-reports").addEventListener("click", () => loadReports());
  $("analytics-days").addEventListener("change",()=>loadAdvancedAnalytics().catch(error=>{$("operations-note").textContent=error.message;}));
  $("search-button").addEventListener("click",()=>{query=$("search").value.trim();page=1;loadUsers().catch(()=>{});});
  $("refresh").addEventListener("click",()=>loadDashboard().catch(error=>{$("users-status").textContent=error.message;}));
  $("previous").addEventListener("click",()=>{page=Math.max(1,page-1);loadUsers().catch(()=>{});});
  $("next").addEventListener("click",()=>{page+=1;loadUsers().catch(()=>{});});
  $("logout").addEventListener("click",()=>{token=null;page=1;query="";$("dashboard").classList.add("hidden");$("login-panel").classList.remove("hidden");$("login-form").reset();$("login-status").textContent="Signed out.";});
})();
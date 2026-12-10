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
  async function loadDashboard() {
    const [overview] = await Promise.all([request("/admin/overview")]);
    const labels = [["Total users",overview.counts.users],["Administrators",overview.counts.administrators],["Groups",overview.counts.groups],["Direct messages",overview.counts.directMessages],["Group messages",overview.counts.groupMessages],["New users · 7 days",overview.counts.newUsers7d],["Direct messages · 7 days",overview.counts.directMessages7d],["Group messages · 7 days",overview.counts.groupMessages7d]];
    $("metrics").replaceChildren(...labels.map(([label,value])=>{const card=element("div");card.className="metric";card.append(element("span",label),element("strong",Number(value).toLocaleString()));return card;}));
    const table=element("table"), head=element("tr"); ["Date","Direct messages","Group messages"].forEach(v=>head.append(element("th",v))); table.append(head);
    overview.daily.forEach(row=>{const tr=element("tr");[row.day,row.directMessages,row.groupMessages].forEach(v=>tr.append(element("td",v)));table.append(tr);});
    $("daily").replaceChildren(table);
    await Promise.all([loadUsers(),loadAudit()]);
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
  async function loadAudit() {
    const data=await request("/admin/audit"); const table=element("table"), head=element("tr");
    ["When","Administrator","Action","Target"].forEach(v=>head.append(element("th",v)));table.append(head);
    data.events.forEach(item=>{const tr=element("tr");[new Date(item.createdAt+"Z").toLocaleString(),item.actorUsername,item.action,item.targetUsername||"Deleted account"].forEach(v=>tr.append(element("td",v)));table.append(tr);});
    $("audit").replaceChildren(table);
  }
  $("search-button").addEventListener("click",()=>{query=$("search").value.trim();page=1;loadUsers().catch(()=>{});});
  $("refresh").addEventListener("click",()=>loadDashboard().catch(error=>{$("users-status").textContent=error.message;}));
  $("previous").addEventListener("click",()=>{page=Math.max(1,page-1);loadUsers().catch(()=>{});});
  $("next").addEventListener("click",()=>{page+=1;loadUsers().catch(()=>{});});
  $("logout").addEventListener("click",()=>{token=null;page=1;query="";$("dashboard").classList.add("hidden");$("login-panel").classList.remove("hidden");$("login-form").reset();$("login-status").textContent="Signed out.";});
})();
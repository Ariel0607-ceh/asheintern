import React, { useEffect, useRef, useState } from "react";
import { Account, Workspace, workspaceSectionLabels } from "./Workspace.jsx";

const day = () => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kuala_Lumpur", year: "numeric", month: "2-digit", day: "2-digit",
}).format(new Date());

const sampleEmail = "staff@example.test";
const academicEmail = "academic@example.test";
const samplePassword = "Sample-pass";
const sampleVideo = "https://www.youtube.com/watch?v=M7lc1UVf-VE";
const createTitle = "Packing checklist";
const deleteTitle = "Retired sample procedure";
const sampleSops = [
  { sop_id: 1, title: "Order processing", category: "Book orders", content: "1. Check the title and quantity against the purchase order.\n\n   [Media: Sample checklist.webp](#sop-media-3)\n\n2. Confirm stock and review the packing tutorial.\n\n   [Media: Sample YouTube tutorial](#sop-media-4)" },
  { sop_id: 2, title: "Receiving stock", category: "Warehouse", content: "Check the delivery against the packing list and record any differences." },
  { sop_id: 3, title: deleteTitle, category: "Training", content: "An outdated sample procedure that can be safely removed in the walkthrough." },
];

function releasePreviews(files = []) {
  for (const file of files) if (file.preview_url?.startsWith("blob:")) URL.revokeObjectURL(file.preview_url);
}

function sampleWorkspace(role, profiles, records) {
  const { staff, academic } = profiles;
  const { attendance, activities, sops, attachments } = records;
  return async (path, method = "GET", data) => {
    if (role === "staff" && (method !== "GET" || !/^(me|sops|files\/sops\/\d+)$/.test(path)))
      throw Error("Staff accounts can only read company procedures.");
    if (role === "sv_academic" && method !== "GET")
      throw Error("University supervisors can only review student records.");
    if (method === "GET") {
      if (path === "me") return {
        user_id: { student: 1, sv_internship: 2, staff: 3, sv_academic: 4 }[role],
        name: { student: "Sample student", sv_internship: "Sample Ashe supervisor", staff: staff.name, sv_academic: academic.name }[role],
        role,
      };
      if (path === "students") return [{ student_id: 1, name: "Sample student" }];
      if (path === "sops") return sops.slice().sort((a, b) => a.title.localeCompare(b.title));
      if (path === "students/1/attendance") return attendance.slice();
      if (path === "students/1/activities") return activities.slice();
      if (path.startsWith("files/")) return (attachments.get(path) || []).filter(file => file.ready);
      if (path === "users" && role === "sv_internship") return [
        { user_id: 3, name: staff.name, email: staff.email, role: "staff" },
      ];
    }
    if (role === "sv_internship") {
      if (path === "sops" && method === "POST") {
        const sop_id = records.nextSopId++;
        sops.push({ ...data, sop_id });
        return { sop_id };
      }
      const sopId = path.match(/^sops\/(\d+)$/)?.[1];
      if (sopId) {
        const index = sops.findIndex(sop => sop.sop_id === Number(sopId));
        if (index < 0) throw Error("Sample SOP could not be found.");
        if (method === "PUT") sops[index] = { ...sops[index], ...data };
        else if (method === "DELETE") {
          sops.splice(index, 1);
          releasePreviews(attachments.get(`files/sops/${sopId}`));
          attachments.delete(`files/sops/${sopId}`);
        }
        return;
      }
      const fileAction = path.match(/^(files\/sops\/\d+)\/(grant|link|(\d+)\/finish)$/);
      if (fileAction && method === "POST") {
        const [, parent, action, attachmentId] = fileAction;
        const list = attachments.get(parent) || [];
        if (action === "grant") {
          const file = { attachment_id: records.nextAttachmentId++, filename: data.filename, media_type: data.type, preview_url: data.preview_url, ready: false };
          list.push(file);
          attachments.set(parent, list);
          return { attachment_id: file.attachment_id };
        }
        if (action === "link") {
          const attachment_id = records.nextAttachmentId++;
          list.push({ attachment_id, filename: data.label || "Video link", video_url: data.url, media_type: "text/uri-list", ready: true });
          attachments.set(parent, list);
          return { attachment_id };
        } else {
          const file = list.find(item => item.attachment_id === Number(attachmentId));
          if (!file) throw Error("Sample attachment could not be found.");
          file.ready = true;
        }
        return;
      }
    }
    if (path === "students/1/clock" && method === "POST") {
      const current = attendance.find(row => row.date === day());
      if (data.action === "in" && !current) attendance.unshift({
        attendance_id: 2, date: day(), status: "Late", check_in: "09:12", time_source: "Server clock",
      });
      else if (current && data.action === "out") current.check_out = "18:00";
      return;
    }
    if (path === "students/1/activities" && method === "POST") {
      activities.unshift({ ...data, activity_id: Date.now() });
      return;
    }
    if (path === "students/1/invite" && method === "POST" && role === "student") {
      academic.email = data.email;
      academic.signedIn = false;
      return { link: "https://example.test/invite#sample-invitation" };
    }
    if (path === "staff-invitations" && method === "POST" && role === "sv_internship") {
      staff.email = data.email;
      return { link: "https://example.test/staff-invite#sample-invitation" };
    }
    throw new Error("This action is unavailable in the sample workspace.");
  };
}

function sampleRequests() {
  const profiles = {
    staff: { name: "Sample staff", email: sampleEmail, password: samplePassword },
    academic: { name: "Sample university supervisor", email: academicEmail, password: samplePassword, signedIn: false },
  };
  const previousDay = new Date(day() + "T00:00:00Z");
  previousDay.setUTCDate(previousDay.getUTCDate() - 1);
  const previousMonth = new Date(day().slice(0, 7) + "-01T00:00:00Z");
  previousMonth.setUTCDate(0);
  if (previousMonth.getTime() === previousDay.getTime()) previousMonth.setUTCDate(0);
  const records = {
    sops: sampleSops.map(sop => ({ ...sop })),
    nextSopId: 4,
    nextAttachmentId: 5,
    attachments: new Map([
      ["files/sops/1", [
        { attachment_id: 1, filename: "Order checklist.pdf", media_type: "application/pdf", ready: true },
        { attachment_id: 3, filename: "Sample checklist.webp", media_type: "image/webp", preview_url: exampleChecklist("image/webp"), ready: true },
        { attachment_id: 4, filename: "Sample YouTube tutorial", media_type: "text/uri-list", video_url: sampleVideo, ready: true },
      ]],
      ["files/activities/1", [{ attachment_id: 2, filename: "Book order review.webp", ready: true }]],
    ]),
    attendance: [{
      attendance_id: 1, date: previousDay.toISOString().slice(0, 10), status: "Present",
      check_in: "08:30", check_out: "18:00", time_source: "Server clock",
    }, { attendance_id: 3, date: previousMonth.toISOString().slice(0, 10), status: "Late", check_in: "09:05", check_out: "18:00", time_source: "Server clock" }],
    activities: [{
      activity_id: 1, date: day(), title: "Review book orders",
      description: "Matched the order list against stock records.", hours_spent: 1,
    }, { activity_id: 2, date: previousMonth.toISOString().slice(0, 10), title: "Prepare stock report", description: "Checked inventory and prepared the monthly report.", hours_spent: 2 }],
  };
  function account(profile, acceptPath) {
    return async (path, method, data) => {
      if (method === "POST" && path === acceptPath) {
        if (data.name && data.password) {
          profile.name = data.name;
          profile.password = data.password;
          profile.signedIn = false;
        } else if (!profile.signedIn) throw Error("Sign in to the sample supervisor account before accepting.");
        return;
      }
      if (method === "POST" && path === "login" && data.email.toLowerCase() === profile.email.toLowerCase() && data.password === profile.password) {
        profile.signedIn = true;
        return;
      }
      throw Error("Use the sample invitation email and the password you chose.");
    };
  }
  return {
    profiles,
    student: sampleWorkspace("student", profiles, records),
    sv_internship: sampleWorkspace("sv_internship", profiles, records),
    staff: sampleWorkspace("staff", profiles, records),
    sv_academic: sampleWorkspace("sv_academic", profiles, records),
    staffAccount: account(profiles.staff, "accept-staff"),
    academicAccount: account(profiles.academic, "accept"),
    dispose() { for (const files of records.attachments.values()) releasePreviews(files); },
    resetExample(tab) {
      if (tab === "attendance") {
        const index = records.attendance.findIndex(row => row.date === day());
        if (index < 0) return false;
        records.attendance.splice(index, 1);
        return true;
      }
      if (tab === "owner-create") {
        const index = records.sops.findIndex(sop => sop.title === createTitle);
        if (index < 0) return false;
        const [removed] = records.sops.splice(index, 1);
        releasePreviews(records.attachments.get(`files/sops/${removed.sop_id}`));
        records.attachments.delete(`files/sops/${removed.sop_id}`);
        return true;
      }
      const title = { "owner-delete": deleteTitle, "owner-edit": "Receiving stock", "owner-files": "Order processing" }[tab];
      if (tab === "owner-files") {
        const sop = records.sops.find(sop => sop.title === title);
        const path = `files/sops/${sop?.sop_id}`;
        const files = records.attachments.get(path) || [];
        const generated = file => file.filename === "SOP-checklist.webp" || (file.filename === "Video link" && file.video_url === sampleVideo);
        const original = sampleSops.find(item => item.title === title);
        if (sop) sop.content = original.content;
        if (files.some(generated)) {
          releasePreviews(files.filter(generated));
          records.attachments.set(path, files.filter(file => !generated(file)));
          return true;
        }
      }
      if (!title || records.sops.some(sop => sop.title === title)) return false;
      records.sops.push({ ...sampleSops.find(sop => sop.title === title), sop_id: records.nextSopId++ });
      return true;
    },
  };
}

const steps = [
  { tab: "sops", title: "Find a company procedure", text: "Search the SOP library by task or category, then read the procedure on the page." },
  { tab: "attendance", title: "Record your attendance", text: "Clock in and clock out during the 9 AM to 6 PM workday. The system automatically marks clock-in after 9 AM as Late. Expand a previous month to review your records." },
  { tab: "activities", title: "Save a daily activity", text: "Enter the date, task, description, and hours. Expand a previous month to review saved activities. You can attach photos to saved activities in your account." },
  { tab: "logbook", title: "Choose your export dates", text: "Select a date range for an editable Word logbook with your attendance, activities, and photos." },
  { tab: "staff-invitations", flow: "staff", role: "sv_internship", title: "Invite a staff member", text: "Open Invite staff, enter their email and copy the invitation link. It has no expiry before acceptance, and registered staff can sign in whenever needed." },
  { tab: "staff-accept", flow: "staff", role: "staff", account: "staff", label: "Accept invitation", title: "Create the staff account", text: "Open the invitation, enter a name and password, then log in with the invited email." },
  { tab: "staff-sops", flow: "staff", role: "staff", label: "Staff SOP access", title: "Read company procedures", text: "Staff land in the SOP library. Search a procedure, see images and watch videos under the relevant steps. Extra reference files are available in Attachments." },
  { tab: "invite", flow: "academic", role: "student", label: "Invite supervisor", title: "Invite your university supervisor", text: "Open University supervisor, enter their email and create an invitation. Copy the link and send it directly to your supervisor, for example through WhatsApp." },
  { tab: "academic-accept", flow: "academic", role: "sv_academic", account: "academic", workspaceTab: "attendance", label: "Accept invitation", title: "Accept the university invitation", text: "New supervisors create an account and sign in. An existing supervisor can log in and accept the invitation using the account they already have." },
  { tab: "academic-attendance", flow: "academic", role: "sv_academic", workspaceTab: "attendance", label: "Review attendance", title: "Review a student’s attendance", text: "Open Attendance, select the linked student and expand a month to review weekdays, status and clock times." },
  { tab: "academic-activities", flow: "academic", role: "sv_academic", workspaceTab: "activities", label: "Review activities", title: "Review a student’s daily activities", text: "Open Daily activities to read the student’s tasks, hours, descriptions and photos. Linked student records are read-only for university supervisors." },
  { tab: "owner-create", flow: "supervisor", role: "sv_internship", workspaceTab: "sops", label: "Create SOP", title: "Create a company procedure", text: "Choose Create SOP, type and format instructions, switch to Accounts and return to the retained draft. Drag the step handles to arrange the procedure before saving." },
  { tab: "owner-edit", flow: "supervisor", role: "sv_internship", workspaceTab: "sops", label: "Edit SOP", title: "Keep procedures up to date", text: "Find a procedure, choose Edit, update the instructions and save the changes." },
  { tab: "owner-files", flow: "supervisor", role: "sv_internship", workspaceTab: "sops", label: "Add step media", title: "Illustrate procedure steps", text: "Open Edit, add an image or video directly to its step, and add a YouTube link to another step. Preview and save everything together." },
  { tab: "owner-delete", flow: "supervisor", role: "sv_internship", workspaceTab: "sops", label: "Delete SOP", title: "Remove an outdated procedure", text: "Find the procedure, choose Delete and confirm. Deleting an SOP also removes its saved attachments." },
  { tab: "owner-attendance", flow: "supervisor", role: "sv_internship", workspaceTab: "attendance", label: "Review attendance", title: "Review intern attendance", text: "Open Attendance, select an assigned student and expand a month to review weekdays, status and clock times." },
  { tab: "owner-activities", flow: "supervisor", role: "sv_internship", workspaceTab: "activities", label: "Review activities", title: "Review intern activities", text: "Open Daily activities and select an assigned student to review tasks, hours, descriptions and photos." },
];
const flows = [
  ["internship", "Student"], ["supervisor", "Ashe supervisor"], ["academic", "University supervisor"], ["staff", "Staff"],
];
const tabFor = step => step.workspaceTab || (step.role === "staff" ? "sops" : step.tab);
const travelTime = 1900;
const actionPause = 900;

function setInput(input, value) {
  if (input.isContentEditable) {
    input.focus();
    input.ownerDocument.getSelection().selectAllChildren(input);
    const clipboard = new DataTransfer();
    clipboard.setData("text/plain", value);
    input.dispatchEvent(new ClipboardEvent("paste", { clipboardData: clipboard, bubbles: true, cancelable: true }));
    return;
  }
  const prototype = input.ownerDocument.defaultView[input.tagName === "TEXTAREA" ? "HTMLTextAreaElement" : "HTMLInputElement"].prototype;
  Object.getOwnPropertyDescriptor(prototype, "value").set.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function exampleChecklist(type = "image/png") {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 180;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#100d39";
  ctx.font = "bold 18px Arial";
  ctx.fillText("SOP packing checklist", 16, 30);
  ctx.font = "14px Arial";
  ["Check order quantity", "Verify book condition", "Record packed items"].forEach((line, index) => {
    ctx.strokeRect(16, 50 + index * 35, 14, 14);
    ctx.fillText(line, 40, 62 + index * 35);
  });
  return canvas.toDataURL(type);
}

function selectExampleFile(input) {
  const bytes = Uint8Array.from(atob(exampleChecklist().split(",")[1]), char => char.charCodeAt(0));
  const files = new DataTransfer();
  files.items.add(new File([bytes], "SOP-checklist.png", { type: "image/png" }));
  input.files = files.files;
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

export function WorkspaceWalkthrough() {
  const [requests] = useState(sampleRequests);
  const [index, setIndex] = useState(0);
  const [onboardingStage, setOnboardingStage] = useState("invite");
  const [previewRevision, revisePreview] = useState(0);
  const [cursor, setCursor] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [actionText, setActionText] = useState("");
  const frame = useRef(null);
  const viewport = useRef(null);
  const run = useRef(0);
  const highlighted = useRef(null);
  const step = steps[index];
  const flow = step.flow || "internship";
  const flowSteps = steps.map((item, i) => ({ item, i })).filter(({ item }) => (item.flow || "internship") === flow);
  const stepNumber = flowSteps.findIndex(({ i }) => i === index) + 1;
  const role = step.role || "student";
  const accepting = Boolean(step.account);
  const showingAccount = accepting && onboardingStage !== "workspace";
  const workspaceTab = tabFor(step);
  const profile = accepting ? requests.profiles[step.account] : null;
  const windowTitle = showingAccount
    ? `${step.account === "staff" ? "Staff" : "University supervisor"} ${onboardingStage === "invite" ? "invitation" : "login"}`
    : { student: "Student workspace", sv_internship: "Ashe supervisor workspace", staff: "Staff workspace", sv_academic: "University supervisor workspace" }[role];

  useEffect(() => () => { run.current += 1; requests.dispose(); }, [requests]);

  function stop() {
    run.current += 1;
    setPlaying(false);
    setCursor(null);
    highlighted.current?.removeAttribute("data-demo-target");
    highlighted.current = null;
    setActionText("");
  }

  function choose(next) {
    stop();
    setIndex(next);
    setOnboardingStage("invite");
    viewport.current.scrollTop = 0;
  }

  async function play() {
    const id = ++run.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const advance = (ms) => new Promise((resolve) => setTimeout(resolve, reduced ? Math.min(ms, 800) : ms));
    setPlaying(true);
    setActionText("Opening the sample screen…");
    viewport.current.scrollTop = 0;
    if (accepting) setOnboardingStage("invite");
    setCursor({ x: 20, y: 63, click: false });
    const previewBounds = frame.current.getBoundingClientRect();
    if (previewBounds.top > innerHeight - 160 || previewBounds.bottom < 0) frame.current.scrollIntoView({ block: "start", behavior: "instant" });
    const pointAt = async (find, action, caption) => {
      let element;
      for (let tries = 0; tries < 90 && id === run.current; tries += 1) {
        element = typeof find === "function" ? find() : [...viewport.current.querySelectorAll(find)].find(item => !item.closest("[hidden]"));
        if (element?.closest("[hidden]") || !element?.getClientRects().length) element = null;
        if (element) break;
        await new Promise(resolve => setTimeout(resolve, 55));
      }
      if (id !== run.current) return;
      if (!element) throw Error("The sample control could not be reached. Replay this step to try again.");
      let rect = element.getBoundingClientRect();
      const nav = element.closest(".portal-sidebar nav");
      if (nav) {
        const navBounds = nav.getBoundingClientRect();
        if (rect.left < navBounds.left || rect.right > navBounds.right) {
          nav.scrollLeft += rect.left - navBounds.left - 8;
          rect = element.getBoundingClientRect();
        }
      }
      const bounds = viewport.current.getBoundingClientRect();
      if (rect.top < bounds.top || rect.bottom > bounds.bottom)
        viewport.current.scrollTop += rect.top - bounds.top - 35;
      rect = element.getBoundingClientRect();
      const stage = frame.current.getBoundingClientRect();
      const position = {
        x: Math.max(bounds.left + 10, Math.min(rect.left + Math.min(rect.width / 2, 56), bounds.right - 25)) - stage.left,
        y: Math.max(bounds.top + 8, Math.min(rect.top + Math.min(rect.height / 2, 35), bounds.bottom - 28)) - stage.top,
      };
      highlighted.current?.removeAttribute("data-demo-target");
      highlighted.current = element;
      element.setAttribute("data-demo-target", "true");
      const label = element.getAttribute("aria-label") || element.closest("label")?.textContent?.trim() || element.textContent?.trim() || element.getAttribute("name")?.replaceAll("_", " ") || "this field";
      const verb = element.matches("input:not([readonly]),textarea,[contenteditable=true]") ? "Enter" : action ? "Select" : "Review";
      setActionText(caption || `${verb} ${label.replace(/\s+/g, " ").slice(0, 65)}`);
      setCursor({ ...position, moving: !reduced, click: false });
      await advance(travelTime);
      if (id !== run.current) return;
      if (action) action(element);
      setCursor({ ...position, moving: false, click: Boolean(action) });
      await advance(actionPause);
    };
    const click = (element) => element.click();
    const type = (value) => (element) => setInput(element, value);
    const article = title => [...viewport.current.querySelectorAll(".workspace article")]
      .find(element => element.querySelector("h3")?.textContent === title);
    const articleButton = (title, label) => [...(article(title)?.querySelectorAll("button") || [])]
      .find(button => button.textContent.trim() === label);
    const search = title => pointAt('input[name="sop-search"]', type(title));
    const builderButton = label => [...viewport.current.querySelectorAll(".sop-builder button")].find(button => button.textContent.trim() === label);
    const stepCard = index => viewport.current.querySelectorAll(".sop-step-card")[index];
    const richText = index => stepCard(index)?.querySelector("[contenteditable=true]");
    const formatButton = (index, label) => [...(stepCard(index)?.querySelectorAll(".sop-formatting button") || [])].find(button => button.textContent.includes(label));
    async function dragStep(from, to) {
      const source = () => stepCard(from)?.querySelector(".sop-drag-handle");
      const target = () => stepCard(to)?.querySelector(".sop-drag-handle");
      let held = false, sourceCard, lastX = 0, lastY = 0;
      const pointer = (type, element, x, y) => element.dispatchEvent(new PointerEvent(type, {
        pointerId: 91, pointerType: "mouse", isPrimary: true, bubbles: true, cancelable: true,
        button: 0, buttons: type === "pointerup" || type === "pointercancel" ? 0 : 1, clientX: x, clientY: y,
      }));
      try {
        await pointAt(source, element => {
          sourceCard = element.closest(".sop-step-card");
          const box = element.getBoundingClientRect();
          lastX = box.left + box.width / 2;
          lastY = box.top + box.height / 2;
          pointer("pointerdown", element, lastX, lastY);
          pointer("pointermove", document, lastX, lastY + 9);
          held = true;
        });
        if (!held || id !== run.current) return;
        await pointAt(target, element => {
          const box = element.getBoundingClientRect();
          lastX = box.left + box.width / 2;
          lastY = box.top + box.height / 2;
          pointer("pointermove", document, lastX, lastY);
        });
        await advance(200);
      } finally {
        if (held) pointer(id === run.current ? "pointerup" : "pointercancel", document, lastX, lastY);
      }
      await new Promise(resolve => setTimeout(resolve, 250));
      if (id !== run.current || !sourceCard || stepCard(to) === sourceCard) return;
      // The preview is a nested scrolling surface. If the synthetic pointer
      // misses its drop target, use the sortable handle's keyboard interaction.
      const handle = sourceCard.querySelector(".sop-drag-handle");
      if (!handle) return;
      const key = (element, code, keyValue) => element.dispatchEvent(new KeyboardEvent("keydown", { code, key: keyValue, bubbles: true, cancelable: true }));
      await pointAt(() => handle, element => { element.focus(); key(element, "Space", " "); });
      await pointAt(target, () => key(handle, to < from ? "ArrowUp" : "ArrowDown", to < from ? "ArrowUp" : "ArrowDown"));
      await new Promise(resolve => setTimeout(resolve, 250));
      key(handle, "Space", " ");
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    const saveRecord = () => pointAt(() => builderButton("Save SOP"), click);
    try {
      requests.resetExample(step.tab);
      revisePreview(revision => revision + 1);
      await advance(180);
      if (!accepting) await pointAt(`[data-workspace-tab="${workspaceTab}"]`, click);
      if (step.tab === "sops") {
        await pointAt('input[name="sop-search"]', type("Order processing"));
        await pointAt(".workspace article h3");
      } else if (step.tab === "attendance") {
        await pointAt('.clock-panel .clock-schedule', undefined, "Working hours are 9 AM to 6 PM; Late is calculated automatically");
        const clockIn = () => [...viewport.current.querySelectorAll(".clock-panel button")]
          .find((button) => button.textContent.trim() === "Clock in");
        await pointAt(clockIn, click, "Clock in to record your start time");
        await pointAt('.clock-panel .clock-status', undefined, "The sample 9:12 AM arrival is automatically marked Late");
        await pointAt(() => [...viewport.current.querySelectorAll(".clock-panel button")].find(button => button.textContent.trim() === "Clock out"), click, "Clock out to record your finish time");
        await pointAt(() => viewport.current.querySelector(".attendance-month:not([open]) > summary"), click, "Expand a previous month of attendance history");
        await pointAt(() => viewport.current.querySelector(".attendance-month:last-child[open] .attendance-weekday"), undefined, "Review the date and weekday");
      } else if (step.tab === "activities") {
        for (const [field, value] of [["date", day()], ["title", "Check incoming orders"], ["description", "Reviewed quantities before confirming the delivery."], ["hours_spent", "1"]])
          await pointAt(`[name="${field}"]`, type(value));
        await pointAt('.workspace form button[type="submit"], .workspace form .button', click);
        await pointAt(() => viewport.current.querySelector('.activity-month:not([open]) > summary'), click, "Expand a previous month of activities");
        await pointAt(() => viewport.current.querySelector('.activity-month:last-child[open] article h3'), undefined, "Review a saved activity from the previous month");
      } else if (step.tab === "logbook") {
        await pointAt('input[name="from"]', type(day()));
        await pointAt('input[name="to"]', type(day()));
        await pointAt(".workspace form .button", click);
        await pointAt('.workspace form [role="status"]');
      } else if (step.tab === "staff-invitations" || step.tab === "invite") {
        await pointAt('input[name="email"]', type(step.tab === "invite" ? academicEmail : sampleEmail));
        await pointAt(".workspace form .button", click);
        await pointAt(".workspace input[readonly]");
        await pointAt(() => [...viewport.current.querySelectorAll(".workspace button")]
          .find(button => button.textContent.trim() === "Copy link"), click);
      } else if (accepting) {
        await pointAt('input[name="name"]', type(step.account === "academic" ? "Sample university supervisor" : "Sample staff"), "Enter the invited person's name");
        await pointAt('input[name="password"]', type(samplePassword));
        await pointAt(".workspace form .button", click);
        await pointAt('input[name="email"]', type(profile.email));
        await pointAt('input[name="password"]', type(samplePassword));
        await pointAt(".workspace form .button", click);
        await pointAt(`[data-workspace-tab="${workspaceTab}"]`);
      } else if (step.tab === "staff-sops") {
        await pointAt('input[name="sop-search"]', type("Order processing"));
        await pointAt(".workspace article h3");
        await pointAt(".workspace article .sop-content img");
        await pointAt(".workspace article .sop-content .youtube-play", click);
      } else if (["academic-attendance", "academic-activities", "owner-attendance", "owner-activities"].includes(step.tab)) {
        await pointAt('select[aria-label="Student"]', undefined, "Select the assigned sample student");
        if (workspaceTab === "attendance") await pointAt(() => viewport.current.querySelector(".attendance-month:not([open]) > summary"), click, "Expand a previous month of attendance history");
        await pointAt(".workspace article h3");
        if (workspaceTab === "activities") {
          await pointAt(() => article("Review book orders")?.querySelector("details:not([open]) summary"), click);
          await pointAt(() => article("Review book orders")?.querySelector("details[open] a"));
          await pointAt(() => viewport.current.querySelector('.activity-month:not([open]) > summary'), click, "Expand a previous month of activities");
          await pointAt(() => viewport.current.querySelector('.activity-month:last-child[open] article h3'), undefined, "Review the previous month's activity");
        }
      } else if (step.tab === "owner-create") {
        await search("");
        await pointAt(() => [...viewport.current.querySelectorAll(".sop-library-controls button")].find(button => button.textContent.includes("Create SOP")), click);
        for (const [name, value] of [["title", createTitle], ["category", "Warehouse"]])
          await pointAt(`[name="${name}"]`, type(value));
        await pointAt(() => richText(0), type("Check the order quantity and book condition before packing."));
        await pointAt(() => richText(0), element => { element.focus(); element.ownerDocument.getSelection().selectAllChildren(element); });
        await pointAt(() => formatButton(0, "Bold"), click);
        await pointAt('[data-workspace-tab="users"]', click);
        await pointAt('select[aria-label="Account status"]');
        await pointAt('[data-workspace-tab="sops"]', click);
        await pointAt(() => richText(0));
        await pointAt(() => builderButton("+ Add step"), click);
        await pointAt(() => richText(1), type("Confirm shipping details."));
        await pointAt(() => formatButton(1, "Bullets"), click);
        await dragStep(1, 0);
        await pointAt(() => builderButton("Preview SOP"), click);
        await saveRecord();
        await search(createTitle);
        await pointAt(() => article(createTitle)?.querySelector("h3"));
      } else if (step.tab === "owner-edit") {
        await search("Receiving stock");
        await pointAt(() => articleButton("Receiving stock", "Edit"), click);
        await pointAt(() => richText(0), type("Check the delivery against the packing list, photograph any damage and report differences to the supervisor."));
        await saveRecord();
        await pointAt(() => article("Receiving stock")?.querySelector(".sop-content"));
      } else if (step.tab === "owner-files") {
        await search("Order processing");
        const target = () => article("Order processing");
        await pointAt(() => articleButton("Order processing", "Edit"), click);
        await pointAt(() => stepCard(0)?.querySelector('input[type="file"]'), selectExampleFile);
        await pointAt(() => stepCard(0)?.querySelector('img[alt="SOP-checklist.webp"]'));
        await pointAt(() => [...(stepCard(1)?.querySelectorAll("button") || [])].find(button => button.textContent === "+ YouTube or link"), click);
        await pointAt(() => stepCard(1)?.querySelector('input[type="url"]'), type(sampleVideo));
        await pointAt(() => stepCard(1)?.querySelector('.sop-link-entry input:not([type="url"])'), type("Video link"));
        await pointAt(() => [...(stepCard(1)?.querySelectorAll("button") || [])].find(button => button.textContent === "Add link to step"), click);
        await pointAt(() => builderButton("Preview SOP"), click);
        await saveRecord();
        await pointAt(() => target()?.querySelector('.sop-content img[alt="SOP-checklist.webp"]'));
        await pointAt(() => [...(target()?.querySelectorAll(".sop-content .sop-inline-media") || [])]
          .find(element => element.querySelector("small")?.textContent === "Video link")?.querySelector(".youtube-play"), click);
      } else if (step.tab === "owner-delete") {
        await search(deleteTitle);
        await pointAt(() => articleButton(deleteTitle, "Delete"), click);
        await pointAt(() => articleButton(deleteTitle, "Delete SOP"), click);
        await pointAt('.workspace .paper [role="status"]');
      }
      await advance(600);
      if (id === run.current) setActionText(stepNumber === flowSteps.length ? "Step complete · replay or choose another role." : "Step complete · choose Next step or replay.");
    } catch (error) {
      if (id === run.current) setActionText(error.message);
    } finally {
      if (id === run.current) {
        setPlaying(false);
        highlighted.current?.removeAttribute("data-demo-target");
        highlighted.current = null;
        setCursor(value => value && { ...value, moving: false, click: false });
      }
    }
  }

  return (
    <section className="landing-tutorial" id="walkthrough" aria-labelledby="walkthrough-title">
      <div className="wrap">
        <div className="landing-section-head">
          <p className="landing-kicker">Interactive walkthrough</p>
          <h2 id="walkthrough-title">See AsheIntern in action.</h2>
          <p>Play a cursor-led demo on the real workspace screens, or try the sample controls yourself.</p>
        </div>
        <div className="landing-demo">
          <div className="demo-guide">
            <div className="demo-flow" role="group" aria-label="Walkthrough audience">
              {flows.map(([key, label]) => (
                <button key={key} type="button" className="glass" aria-pressed={flow === key}
                  onClick={() => choose(steps.findIndex(item => (item.flow || "internship") === key))}>{label}</button>
              ))}
            </div>
            <ol className="demo-steps" aria-label="Walkthrough steps">
              {flowSteps.map(({ item, i }, number) => (
                <li key={item.tab}><button type="button" className="glass" aria-current={index === i ? "step" : undefined} onClick={() => choose(i)}><span className="demo-step-number" aria-hidden="true">{number + 1}</span>{item.label || workspaceSectionLabels[item.tab]}</button></li>
              ))}
            </ol>
            <div className="demo-instructions" aria-live="polite">
              <div className="demo-step-progress">Step {stepNumber} of {flowSteps.length}<span aria-hidden="true" style={{ "--step-progress": `${stepNumber / flowSteps.length * 100}%` }} /></div>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
              {accepting && <p>Try the sample email <strong>{profile.email}</strong>{step.account === "academic" && <>. For an existing sample account, use <strong>{samplePassword}</strong></>}.</p>}
              <button type="button" className="button glass demo-play" onClick={playing ? stop : play}>
                {playing ? "Stop demonstration" : "Play demonstration"}
              </button>
            </div>
          </div>
          <div className="demo-workspace demo-live" ref={frame} aria-label={`${windowTitle} with sample data`}>
            <div className="demo-window-bar"><span>{windowTitle}</span><span>Sample data</span></div>
            <div className="demo-action-caption" role="status"><span aria-hidden="true" className={playing ? "demo-action-dot active" : "demo-action-dot"}/>{actionText || "Ready · play the demonstration or try the controls."}</div>
            <div className="demo-live-viewport" ref={viewport} tabIndex={0} aria-label="Scrollable workspace preview">
              {showingAccount ? (
                <Account key={onboardingStage} path={onboardingStage === "invite" ? (step.account === "staff" ? "/staff-invite" : "/invite") : "/login"}
                  request={step.account === "staff" ? requests.staffAccount : requests.academicAccount} demo token="sample-invitation"
                  demoLoginDestination={onboardingStage === "existing-login" ? "/invite#sample-invitation" : `/workspace?view=${workspaceTab}`}
                  navigate={url => {
                    setOnboardingStage(url.startsWith("/invite") ? "invite" : url.startsWith("/login") ? (url.includes("existing=1") ? "existing-login" : "login") : "workspace");
                    viewport.current.scrollTop = 0;
                  }} />
              ) : (
                <Workspace key={`${role}-${step.tab}-${previewRevision}`} request={requests[role]} demo initialTab={workspaceTab} />
              )}
            </div>
            <div className="demo-step-actions"><button type="button" className="glass" disabled={playing || stepNumber === 1} onClick={() => choose(flowSteps[stepNumber - 2].i)}>‹ Previous</button><button type="button" className="glass demo-frame-play" aria-label={playing ? "Stop this step" : "Play this step"} onClick={playing ? stop : play}>{playing ? "Stop" : "Play"}</button><button type="button" className="glass" disabled={playing || stepNumber === flowSteps.length} onClick={() => choose(flowSteps[stepNumber].i)}>Next step ›</button></div>
            {cursor && <div className="walkthrough-pointer" aria-hidden="true" data-moving={Boolean(cursor.moving)}
              style={{ "--cursor-x": `${cursor.x}px`, "--cursor-y": `${cursor.y}px`, "--cursor-travel": `${travelTime}ms` }}>
              <span className="walkthrough-trail" />
              <span className="walkthrough-trail" />
              <span className="walkthrough-trail" />
              <span className="walkthrough-trail" />
              <span className="walkthrough-cursor" data-click={cursor.click}>
                <svg viewBox="0 0 28 32"><path d="M3 2 24 18 14 19 10 29Z" fill="#ffdc24" stroke="#100d39" strokeWidth="2.2" strokeLinejoin="round" /></svg>
              </span>
            </div>}
          </div>
        </div>
      </div>
    </section>
  );
}

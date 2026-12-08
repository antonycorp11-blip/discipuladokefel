import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const ONESIGNAL_APP_ID = Deno.env.get("ONESIGNAL_APP_ID") ?? ""
const ONESIGNAL_REST_API_KEY = Deno.env.get("ONESIGNAL_REST_API_KEY") ?? ""

serve(async (req) => {
  try {
    if (!ONESIGNAL_APP_ID || !ONESIGNAL_REST_API_KEY) {
      return new Response(
        JSON.stringify({ error: "ONESIGNAL secrets not configured" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      )
    }

    const payload = await req.json()
    const { type, title, message, target_id, target_role, table, record } = payload

    let finalTitle = title || "Notificação Kefel"
    let finalMessage = message || "Você tem uma nova atualização."
    let finalType = type

    // Apenas notificações relevantes (sem spam por leitura ou favorito)
    if (table === "kefel_relatorios" && type === "INSERT") {
      finalTitle = "Novo Relatório Enviado"
      finalMessage = "Um novo relatório de célula/culto foi registrado para conferência."
      finalType = "master_report"
    } else if (table === "kefel_eventos" && type === "INSERT") {
      finalTitle = "Novo Evento no Discipulado"
      finalMessage = `${record?.titulo || "Confira a agenda"} — toque para se inscrever.`
      finalType = "broadcast"
    } else if (table === "kefel_oracao" && type === "INSERT") {
      finalTitle = "Novo Pedido de Oração"
      finalMessage = "Um irmão compartilhou um pedido de oração. Vamos interceder juntos."
      finalType = "broadcast"
    }

    const notificationBody: Record<string, unknown> = {
      app_id: ONESIGNAL_APP_ID,
      target_channel: "push",
      headings: { en: finalTitle, pt: finalTitle },
      contents: { en: finalMessage, pt: finalMessage },
    }

    if (finalType === "broadcast" || type === "broadcast") {
      notificationBody.included_segments = ["All"]
    } else if (target_role === "master" || finalType === "master_report") {
      notificationBody.filters = [
        { field: "tag", key: "role", relation: "=", value: "master" },
      ]
    } else if (target_id) {
      notificationBody.include_aliases = { external_id: [target_id] }
    }

    const res = await fetch("https://onesignal.com/api/v1/notifications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${ONESIGNAL_REST_API_KEY}`,
      },
      body: JSON.stringify(notificationBody),
    })

    const data = await res.json()
    return new Response(JSON.stringify(data), {
      headers: { "Content-Type": "application/json" },
    })
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 })
  }
})

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const ONESIGNAL_APP_ID = Deno.env.get("ONESIGNAL_APP_ID") ?? ""
const ONESIGNAL_REST_API_KEY = Deno.env.get("ONESIGNAL_REST_API_KEY") ?? ""

serve(async () => {
  try {
    if (!ONESIGNAL_APP_ID || !ONESIGNAL_REST_API_KEY) {
      return new Response(
        JSON.stringify({ error: "ONESIGNAL secrets not configured" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      )
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    )

    const now = new Date()
    const brDate = new Date(now.getTime() - 3 * 60 * 60 * 1000)
    const dayNames = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"]
    const currentDayName = dayNames[brDate.getDay()]

    let targetUserIds: string[] = []
    const notificationTitle = "Kefel Discipulado"
    let notificationMessage = ""

    if (currentDayName === "Domingo") {
      const { data: leaders } = await supabaseAdmin
        .from("kefel_profiles")
        .select("id")
        .eq("role", "lider")

      targetUserIds = leaders?.map((l) => l.id) || []
      notificationMessage = "Líder, o culto acabou! Envie o relatório de presentes pelo app."
    } else {
      const { data: celulas } = await supabaseAdmin
        .from("kefel_celulas")
        .select("lider_id")
        .eq("dia_semana", currentDayName)
        .not("lider_id", "is", null)

      targetUserIds = celulas?.map((c) => c.lider_id) || []
      notificationMessage = "Dia de Célula! Não esqueça de enviar o relatório de presença."
    }

    if (targetUserIds.length > 0) {
      await fetch("https://onesignal.com/api/v1/notifications", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${ONESIGNAL_REST_API_KEY}`,
        },
        body: JSON.stringify({
          app_id: ONESIGNAL_APP_ID,
          target_channel: "push",
          include_aliases: { external_id: targetUserIds },
          headings: { en: notificationTitle, pt: notificationTitle },
          contents: { en: notificationMessage, pt: notificationMessage },
          priority: 10,
        }),
      })
    }

    return new Response(JSON.stringify({ ok: true, notified: targetUserIds.length }), {
      headers: { "Content-Type": "application/json" },
    })
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 })
  }
})

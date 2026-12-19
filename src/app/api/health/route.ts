import { NextResponse } from "next/server";
import { getComposition } from "../../../composition";

export async function GET() {
  const { registeredModules, clock } = getComposition();
  return NextResponse.json({
    status: "ok",
    dateLima: clock.todayLimaIso(),
    modules: registeredModules,
  });
}

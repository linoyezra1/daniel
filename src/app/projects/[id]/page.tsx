"use client";

import { useParams } from "next/navigation";
import { ProjectDetailView } from "@/components/projects/project-detail-view";

export default function ProjectPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  return <ProjectDetailView key={id} id={id} />;
}

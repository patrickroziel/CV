import { ExperienceSection } from "@/components/sections/ExperienceSection";
import { ProjectsSection } from "@/components/sections/ProjectsSection";
import { SkillsSection } from "@/components/sections/SkillsSection";
import { EducationSection } from "@/components/sections/EducationSection";
import { LanguagesSection } from "@/components/sections/LanguagesSection";
import { QuotesSection } from "@/components/quotes/QuotesSection";
import { ContactSection } from "@/components/sections/ContactSection";
import { SectionVisibility } from "@/components/shared/SectionVisibility";
import { ShowreelEmbed } from "@/components/shared/ShowreelEmbed";
import { WorkSidebar, WorkMenu } from "@/components/work/WorkSidebar";
import { UniversesWidget } from "@/components/notes/UniversesWidget";
import { WorkTagTicker } from "@/components/work/WorkTagTicker";
import { WorkCategoryDock } from "@/components/work/WorkCategoryDock";

export default function Home() {
  return (
    <main className="no-print relative z-10 min-h-screen pb-36 pt-24 sm:pt-28">
      <div className="mx-auto grid min-w-0 max-w-[1180px] gap-4 px-3 sm:px-6 md:grid-cols-[220px_minmax(0,1fr)] md:gap-10 lg:gap-16 lg:px-8">
        <aside className="grid min-w-0 gap-3">
          <div className="universe-rail">
            <WorkSidebar />
          </div>
          <div className="md:hidden">
            <WorkMenu />
          </div>
        </aside>

        <section className="work-notes-main min-w-0">
          <div data-site-tools-slot className="site-tools-slot section-site-tools" />
          <SectionVisibility id="home" className="work-note-section">
            <ShowreelEmbed />
          </SectionVisibility>
          <SectionVisibility id="experience" className="work-note-section">
            <ExperienceSection />
          </SectionVisibility>
          <SectionVisibility id="projects" className="work-note-section">
            <ProjectsSection />
          </SectionVisibility>
          <UniversesWidget current="work" />
          <SectionVisibility id="skills" className="work-note-section">
            <SkillsSection />
          </SectionVisibility>
          <SectionVisibility id="education" className="work-note-section">
            <EducationSection />
          </SectionVisibility>
          <SectionVisibility id="languages" className="work-note-section">
            <LanguagesSection />
          </SectionVisibility>
          <SectionVisibility id="quotes" className="work-note-section">
            <QuotesSection />
          </SectionVisibility>
          <SectionVisibility id="contact" className="work-note-section">
            <ContactSection />
          </SectionVisibility>
        </section>
      </div>
      <WorkTagTicker />
      <WorkCategoryDock />
    </main>
  );
}

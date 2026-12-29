import { HeroLook } from "./scenes/HeroLook";
import { HeadLab } from "./scenes/HeadLab";
import React from "react";
import { Composition } from "remotion";
import "./comic3d/overlays/fonts";
import { HOOK_FRAMES, SentryVsDoom, TOTAL_FRAMES } from "./scenes/SentryVsDoom";
import { SmallsHat, SMALLS_TOTAL_FRAMES } from "./scenes/SmallsHat";
import { SmallsLook } from "./scenes/SmallsLook";
import { Thumbnail } from "./scenes/Thumbnail";
import { SpideyTest } from "./scenes/SpideyTest";
import { SpideyDoomsday, SPIDEY_TOTAL_FRAMES } from "./scenes/SpideyDoomsday";
import { SpideyThumbnail } from "./scenes/SpideyThumbnail";
import { FLASH_TOTAL_FRAMES, FlashUnbeatable } from "./scenes/FlashUnbeatable";
import { SUPERMAN_TOTAL_FRAMES, SupermanSentry } from "./scenes/SupermanSentry";
import { EMPEROR_TOTAL_FRAMES, EmperorDoom } from "./scenes/EmperorDoom";
import { DOOMSDAY_TOTAL_FRAMES, DoomsdayGoal } from "./scenes/DoomsdayGoal";
import { DOOMSDAY2_TOTAL_FRAMES, DoomsdayGoal2 } from "./scenes/DoomsdayGoal2";
import { DoomThreats, THREATS_TOTAL_FRAMES } from "./scenes/DoomThreats";
import { DoomThreats2, THREATS2_TOTAL_FRAMES } from "./scenes/DoomThreats2";
import { HULK_TOTAL_FRAMES, HulkSentry } from "./scenes/HulkSentry";
import { CastSheet, PoseSheet } from "./scenes/CastSheet";
import { ARMY_TOTAL_FRAMES, DoomArmy } from "./scenes/DoomArmy";
import { DoomTony, TONY_TOTAL_FRAMES } from "./scenes/DoomTony";
import { DoomWitches, WITCHES_TOTAL_FRAMES } from "./scenes/DoomWitches";
import { WitchLook } from "./scenes/WitchLook";
import { FlashLook } from "./scenes/FlashLook";
import { BuddySheet } from "./scenes/BuddySheet";
import { COST_TOTAL_FRAMES, SpideyCost } from "./scenes/SpideyCost";
import { SurviveCast } from "./scenes/SurviveCast";
import { BatCast } from "./scenes/BatCast";
import { SuitsCast } from "./scenes/SuitsCast";
import { FlashRace, RACE_TOTAL_FRAMES } from "./scenes/FlashRace";
import { RaceCast } from "./scenes/RaceCast";
import { ArmsCast, ARMS_FRAMES, SpideyArms } from "./scenes/SpideyArms";
import { ArmsLook } from "./scenes/ArmsLook";
import { NewCast } from "./scenes/NewCast";
import { LineupSheet } from "./scenes/LineupSheet";
import { SentrySheet, SHOTS as SENTRY_SHOTS } from "./scenes/SentrySheet";
import { CardTake } from "./scenes/CardTake";
import { SpiderTake, spiderTakeSize } from "./scenes/SpiderTakes";
import { ACT_FRAMES, ActSheet } from "./scenes/ActSheet";
import { NextLook } from "./scenes/NextLook";
import { SpideySuits, SUITS_TOTAL_FRAMES } from "./scenes/SpideySuits";
import { BagMan, BAGMAN_TOTAL_FRAMES } from "./scenes/BagMan";
import { SurviveDoomsday, SURVIVE_TOTAL_FRAMES } from "./scenes/SurviveDoomsday";
import { BATMAN_TOTAL_FRAMES, WhyBatman } from "./scenes/WhyBatman";

export const Root: React.FC = () => (
  <>
    {/* The full Short. */}
    <Composition id="SentryVsDoom" component={SentryVsDoom} durationInFrames={TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    {/* "Could Spider-Man appear in Avengers: Doomsday?" */}
    <Composition id="SpideyDoomsday" component={SpideyDoomsday} durationInFrames={SPIDEY_TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="SpideyThumbnail" component={SpideyThumbnail} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{ variant: "half" }} />
    {/* Long form (16:9): "Everything Being Spider-Man Cost Peter Parker". Pilot = the hook + number one. */}
    <Composition id="SpideyCost" component={SpideyCost} durationInFrames={COST_TOTAL_FRAMES} fps={30} width={1920} height={1080} />
    {/* Look test for the big-head cast (expression sheet). */}
    <Composition id="BuddySheet" component={BuddySheet} durationInFrames={30} fps={30} width={1080} height={1920} />
    {/* "Why the Flash is impossible to defeat" */}
    {/* "Emperor Doom: the day Doom ruled the world" */}
    <Composition id="EmperorDoom" component={EmperorDoom} durationInFrames={EMPEROR_TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    {/* "What Doom wants in Avengers: Doomsday" */}
    <Composition id="DoomsdayGoal" component={DoomsdayGoal} durationInFrames={DOOMSDAY_TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="DoomsdayGoal2" component={DoomsdayGoal2} durationInFrames={DOOMSDAY2_TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="DoomThreats" component={DoomThreats} durationInFrames={THREATS_TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="SurviveDoomsday" component={SurviveDoomsday} durationInFrames={SURVIVE_TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="WhyBatman" component={WhyBatman} durationInFrames={BATMAN_TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="BatmanThumbnail" component={WhyBatman} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ audio: false, thumb: "none" }} />
    <Composition id="SurviveThumbnail" component={SurviveDoomsday} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ audio: false, thumb: "none" }} />
    <Composition id="BatCast" component={BatCast} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="BatCast2" component={BatCast} defaultProps={{ sheet: 2 }} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="BatCast3" component={BatCast} defaultProps={{ sheet: 3 }} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="BatCast4" component={BatCast} defaultProps={{ sheet: 4 }} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="BatCast5" component={BatCast} defaultProps={{ sheet: 5 }} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="BagMan" component={BagMan} durationInFrames={BAGMAN_TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="SpideySuits" component={SpideySuits} durationInFrames={SUITS_TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="SuitsCast" component={SuitsCast} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="FlashRace" component={FlashRace} durationInFrames={RACE_TOTAL_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="ArmsCast" component={ArmsCast} durationInFrames={30} fps={30} width={1920} height={1080} />
    <Composition id="ArmsLook" component={ArmsLook} durationInFrames={6} fps={30} width={1920} height={1080} defaultProps={{ zoom: false }} />
    <Composition id="SpideyArms" component={SpideyArms} durationInFrames={ARMS_FRAMES} fps={30} width={1080} height={1920} defaultProps={{}} />
    <Composition id="RaceCast" component={RaceCast} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="RaceCast2" component={RaceCast} defaultProps={{ sheet: 2 }} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="RaceCast3" component={RaceCast} defaultProps={{ sheet: 3 }} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="NewCast" component={NewCast} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="ActSheet" component={ActSheet} durationInFrames={ACT_FRAMES} fps={30} width={600} height={600} defaultProps={{}} />
    <Composition id="NextLook" component={NextLook} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{}} />
    <Composition id="SpiderTake" component={SpiderTake} durationInFrames={1604} fps={30} width={2400} height={2800} defaultProps={{}} calculateMetadata={spiderTakeSize} />
    <Composition id="CardTake" component={CardTake} durationInFrames={48} fps={30} width={1200} height={1200} defaultProps={{}} />
    <Composition id="LineupSheet" component={LineupSheet} durationInFrames={60} fps={30} width={1200} height={1200} defaultProps={{ list: [{ who: "sim" as const }] }} />
    <Composition id="SentrySheet" component={SentrySheet} durationInFrames={SENTRY_SHOTS.length} fps={30} width={1200} height={1200} />
    <Composition id="SuitsCast2" component={SuitsCast} defaultProps={{ sheet: 2 }} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="SuitsCast3" component={SuitsCast} defaultProps={{ sheet: 3 }} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="SurviveCast" component={SurviveCast} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="SurviveHeads" component={SurviveCast} defaultProps={{ heads: true }} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="DoomThreats2" component={DoomThreats2} durationInFrames={THREATS2_TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    {/* "Superman vs the Sentry: who wins?" */}
    <Composition id="HulkSentry" component={HulkSentry} durationInFrames={HULK_TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="SupermanSentry" component={SupermanSentry} durationInFrames={SUPERMAN_TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="FlashUnbeatable" component={FlashUnbeatable} durationInFrames={FLASH_TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    {/* Still thumbnails ("|" splits the text into two lines). */}
    <Composition id="FlashThumbnail" component={FlashUnbeatable} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ audio: false, thumb: "HE ALREADY|WON" }} />
    <Composition id="SupermanSentry3D" component={SupermanSentry} durationInFrames={SUPERMAN_TOTAL_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ solid: true }} />
    <Composition id="HeroLook" component={HeroLook} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="HeadLab" component={HeadLab} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="SupermanThumbnail" component={SupermanSentry} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ audio: false, thumb: "none" }} />
    <Composition id="HeadSheet" component={CastSheet} defaultProps={{ heads: true }} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="PoseSheet" component={PoseSheet} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="PoseSheet2" component={PoseSheet} defaultProps={{ part: 1 }} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="CastSheet" component={CastSheet} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="DoomArmy" component={DoomArmy} durationInFrames={ARMY_TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="ArmyThumbnail" component={DoomArmy} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ audio: false, thumb: "ONE|HAND" }} />
      <Composition id="ArmyThumbnail2" component={DoomArmy} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ audio: false, thumb: "DOOM'S|ARMY", thumbShot: "army" as const }} />
      <Composition id="ArmyThumbnail3" component={DoomArmy} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ audio: false, thumb: "DOOM'S|ARMY", thumbShot: "loom" as const }} />
    <Composition id="DoomTony" component={DoomTony} durationInFrames={TONY_TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="DoomWitches" component={DoomWitches} durationInFrames={WITCHES_TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    {/* Still thumbnail for the witches Short ("|" splits the text: left, right, centre). */}
    <Composition id="WitchesThumbnail" component={DoomWitches} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{ audio: false, thumb: "WHO|ARE|THEY?" }} />
    <Composition id="SmallsHat" component={SmallsHat} durationInFrames={SMALLS_TOTAL_FRAMES} fps={30} width={1080} height={1920} />
    {/* Look test for the lit-3D-set style (Robert Smalls). */}
    <Composition id="SmallsLook" component={SmallsLook} durationInFrames={2} fps={30} width={1080} height={1920} defaultProps={{ shot: "wide" as const }} />
    <Composition id="WitchLook" component={WitchLook} durationInFrames={1} fps={30} width={1080} height={1920} />
    <Composition id="FlashLook" component={FlashLook} durationInFrames={60} fps={30} width={1080} height={1920} />
    {/* Still thumbnail (change the text with --props='{"text":"..."}'). */}
    <Composition id="Thumbnail" component={Thumbnail} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{ text: "0 PUNCHES" }} />
    {/* Look test for the Spider-Man card and rooftop set. */}
    <Composition id="SpideyTest" component={SpideyTest} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{ close: false, symbiote: 0, avengers: false }} />
    {/* Just the hook, as a quick style test. */}
    <Composition id="HookTest" component={SentryVsDoom} durationInFrames={HOOK_FRAMES} fps={30} width={1080} height={1920} />
  </>
);

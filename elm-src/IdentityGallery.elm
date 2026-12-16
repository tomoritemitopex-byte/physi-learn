module IdentityGallery exposing (main)

import Browser
import Html exposing (Html, a, button, div, h1, h2, h3, header, li, main_, p, section, span, strong, text, ul)
import Html.Attributes exposing (attribute, class, href, style, type_)
import Html.Events exposing (onClick)


type Tab
    = Artifacts
    | Relics


type Msg
    = Show Tab
    | Review
    | Preserve
    | Dismiss
    | Reset


type RelicStatus
    = Candidate
    | Reviewed
    | Preserved
    | Dismissed


type alias Model =
    { tab : Tab, relic : RelicStatus }


init : Model
init =
    { tab = Artifacts, relic = Candidate }


update : Msg -> Model -> Model
update msg model =
    case msg of
        Show tab ->
            { model | tab = tab }

        Review ->
            if model.relic == Candidate then { model | relic = Reviewed } else model

        Preserve ->
            if model.relic == Reviewed then { model | relic = Preserved } else model

        Dismiss ->
            if model.relic == Candidate || model.relic == Reviewed then { model | relic = Dismissed } else model

        Reset ->
            { model | relic = Candidate }


palette : String -> List (Html.Attribute msg)
palette background =
    [ style "background" background, style "color" "#eaf5f4" ]


view : Model -> Html Msg
view model =
    main_ ([ class "identityPreview" ] ++ palette "#0b1722" ++ [ style "min-height" "100vh", style "padding" "clamp(18px,4vw,48px)", style "font-family" "system-ui,sans-serif" ])
        [ header [ style "max-width" "1120px", style "margin" "0 auto 34px" ]
            [ a [ href "/", style "color" "#75e5c4" ] [ text "← PHYSI Learn" ]
            , p [ style "color" "#8da8b6", style "letter-spacing" "0.16em", style "margin-top" "35px" ] [ text "YOUR OWN LEARNING UNIVERSE" ]
            , h1 [ style "font-size" "clamp(36px,5vw,64px)", style "margin" "8px 0", style "letter-spacing" "-0.04em" ] [ text "The becoming collection" ]
            , p [ style "color" "#abc1c9", style "max-width" "670px", style "line-height" "1.6" ] [ text "Artifacts grow with your choices. Relics remember the moments that shaped you." ]
            , p [ style "border" "1px solid #6b5d2e", style "border-radius" "12px", style "background" "#282718", style "padding" "12px 16px", style "color" "#eddbab" ] [ strong [] [ text "Design demonstration only. " ], text "These are fictional sample objects generated for this preview, not your personal data, achievements or saved history. Changes reset when you leave." ]
            ]
        , div [ style "max-width" "1120px", style "margin" "auto" ]
            [ div [ style "display" "flex", style "gap" "9px", style "margin-bottom" "24px", attribute "aria-label" "Collection view" ]
                [ tabButton model.tab Artifacts "Evolving artifacts"
                , tabButton model.tab Relics "Preserved relics"
                ]
            , if model.tab == Artifacts then artifactPanel else relicPanel model.relic
            ]
        ]


tabButton : Tab -> Tab -> String -> Html Msg
tabButton active item label =
    button
        [ type_ "button", onClick (Show item), attribute "aria-pressed" (if active == item then "true" else "false"), style "border" "1px solid #49697a", style "border-radius" "999px", style "padding" "12px 20px", style "cursor" "pointer", style "font-size" "15px", style "background" (if active == item then "#60dfbb" else "#172a37"), style "color" (if active == item then "#10232b" else "#eaf5f4") ]
        [ text label ]


card : List (Html Msg) -> Html Msg
card children =
    section [ style "background" "#142b3a", style "border" "1px solid #355468", style "border-radius" "24px", style "padding" "clamp(20px,3vw,38px)", style "min-width" "0" ] children


artifactPanel : Html Msg
artifactPanel =
    div [ style "display" "grid", style "grid-template-columns" "repeat(auto-fit,minmax(min(100%,310px),1fr))", style "gap" "20px" ]
        [ card
            [ p [ style "color" "#8bdcc3" ] [ text "DEVELOPING · STUDY COMPANION" ]
            , div [ attribute "aria-hidden" "true", style "height" "190px", style "display" "grid", style "place-items" "center", style "margin" "20px 0", style "background" "radial-gradient(circle,#246d72 0%,#173b4b 38%,#142b3a 71%)", style "border-radius" "20px", style "font-size" "96px", style "color" "#b8f5df" ] [ text "✧" ]
            , h2 [] [ text "Explorer's Compass" ]
            , p [ style "color" "#c6d9df", style "line-height" "1.6" ] [ text "A symbol of curiosity. Each meaningful exploration can help it develop, but no single question proves mastery." ]
            , p [ style "color" "#92f2d2" ] [ text "Example state: developing" ]
            , h3 [ style "margin-top" "32px" ] [ text "Why it changed" ]
            , ul [ style "color" "#b7cbd1", style "line-height" "1.8" ] [ li [] [ text "Asked a question during a lesson" ], li [] [ text "Returned to a difficult concept" ] ]
            ]
        , card
            [ p [ style "color" "#8bdcc3" ] [ text "A DIFFERENT KIND OF CHOICE" ]
            , div [ attribute "aria-hidden" "true", style "height" "190px", style "display" "grid", style "place-items" "center", style "font-size" "86px", style "color" "#ffdb96", style "background" "radial-gradient(circle,#62502d,#142b3a 70%)", style "border-radius" "20px", style "margin" "20px 0" ] [ text "✦" ]
            , h2 [] [ text "Your path is yours" ]
            , p [ style "color" "#c6d9df", style "line-height" "1.6" ] [ text "Two learners can use the same document and make different choices. Their artifact histories remain separate." ]
            , p [ style "color" "#92f2d2" ] [ text "Future choice: Highlighter or Flashcards" ]
            ]
        ]


relicPanel : RelicStatus -> Html Msg
relicPanel status =
    card
        [ p [ style "color" "#8bdcc3" ] [ text "PRIVATE MOMENT · SAMPLE EXPERIENCE" ]
        , div [ style "font-size" "70px", style "line-height" "1.2", attribute "aria-hidden" "true" ] [ text "◇" ]
        , h2 [ style "font-size" "32px" ] [ text "The First Breakthrough" ]
        , p [ style "color" "#c6d9df", style "line-height" "1.6", style "max-width" "670px" ] [ text "An example of a learner returning to a difficult grammar concept and finding a clearer explanation. A relic remembers the moment, without claiming an official qualification." ]
        , p [ style "color" "#eddbab" ] [ text "Evidence: illustrative learner reflection, not independently verified." ]
        , p [ attribute "role" "status", style "color" "#a3e9d2" ] [ text ("Local demo status: " ++ statusLabel status) ]
        , div [ style "display" "flex", style "gap" "12px", style "flex-wrap" "wrap", style "margin-top" "24px" ] (relicButtons status)
        , p [ style "font-size" "14px", style "color" "#95aeb9", style "margin-top" "28px" ] [ text "Nothing here is connected to your account or stored on a server. Your real relics would require authenticated ownership, evidence and consent." ]
        ]


statusLabel : RelicStatus -> String
statusLabel status =
    case status of
        Candidate -> "candidate, awaiting your review"
        Reviewed -> "reviewed, not yet preserved"
        Preserved -> "preserved in this preview"
        Dismissed -> "dismissed in this preview"


relicButtons : RelicStatus -> List (Html Msg)
relicButtons status =
    case status of
        Candidate -> [ action Review "Review this moment", action Dismiss "Dismiss" ]
        Reviewed -> [ action Preserve "Preserve this relic", action Dismiss "Dismiss" ]
        Preserved -> [ action Reset "Reset preview" ]
        Dismissed -> [ action Reset "Reset preview" ]


action : Msg -> String -> Html Msg
action msg label =
    button [ type_ "button", onClick msg, style "border" "1px solid #65dcbb", style "border-radius" "12px", style "padding" "12px 18px", style "background" "#215c59", style "color" "#ffffff", style "cursor" "pointer", style "font-size" "16px" ] [ text label ]


main : Program () Model Msg
main =
    Browser.sandbox { init = init, update = update, view = view }

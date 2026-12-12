port module Landing exposing (main)

import Browser
import Html exposing (Html, a, article, button, div, footer, h1, h2, h3, header, li, p, section, span, strong, text, ul)
import Html.Attributes exposing (class, href, id, type_)
import Html.Events exposing (onClick)
import Json.Decode as Decode


main : Program Flags Model Msg
main =
    Browser.element
        { init = init
        , view = view
        , update = update
        , subscriptions = \_ -> Sub.none
        }



-- FLAGS


type alias Flags =
    { dbDown : Bool
    , lessons : List Lesson
    }


type alias Lesson =
    { slug : String
    , title : String
    , topic : String
    }


flagsDecoder : Decode.Decoder Flags
flagsDecoder =
    Decode.map2 Flags
        (Decode.field "dbDown" Decode.bool)
        (Decode.field "lessons"
            (Decode.list
                (Decode.map3 Lesson
                    (Decode.field "slug" Decode.string)
                    (Decode.field "title" Decode.string)
                    (Decode.field "topic" Decode.string)
                )
            )
        )



-- PORTS


port reloadPage : () -> Cmd msg



-- MODEL


type alias Model =
    { dbDown : Bool
    , lessons : List Lesson
    }


init : Flags -> ( Model, Cmd Msg )
init flags =
    ( { dbDown = flags.dbDown, lessons = flags.lessons }
    , Cmd.none
    )



-- UPDATE


type Msg
    = RetryClicked
    | ReportClicked


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        RetryClicked ->
            ( model, reloadPage () )

        ReportClicked ->
            ( model, Cmd.none )



-- VIEW


steps : List { number : String, title : String, copy : String }
steps =
    [ { number = "01"
      , title = "Understand"
      , copy = "Start with the exact question, note or idea that is not making sense yet."
      }
    , { number = "02"
      , title = "Explore"
      , copy = "Work through a visual example and change one assumption at a time."
      }
    , { number = "03"
      , title = "Check"
      , copy = "Answer a short question that tests the idea, not just memory."
      }
    , { number = "04"
      , title = "Review"
      , copy = "See what clicked, what needs another pass and where to continue."
      }
    ]


view : Model -> Html Msg
view model =
    Html.main_ []
        [ header [ class "topbar" ]
            [ a [ class "brand focus", href "#top" ]
                [ span [ class "brandMark" ] [ text "P" ]
                , span [] [ text "PHYSI Learn" ]
                ]
            , span [ class "ecosystem" ] [ text "A PHYSI ecosystem project" ]
            ]
        , section
            [ id "top", class "hero" ]
            [ p [ class "eyebrow" ] [ text "Learning that starts with your question" ]
            , h1 [] [ text "Make the difficult part make sense." ]
            , p [ class "lede" ]
                [ text "Bring a course note, a problem or one confusing idea. PHYSI Learn guides you through understanding, exploration, a quick check and a useful review." ]
            , div [ class "questionCard" ]
                [ p [ class "questionCardLabel" ] [ text "Start from a published lesson" ]
                , lessonPanel model
                , p [ class "notice" ]
                    [ text "AI explanations can be wrong. Check important work against your course material or lecturer." ]
                ]
            ]
        , section
            [ id "learning-loop", class "loop" ]
            [ div [ class "sectionHeading" ]
                [ p [ class "eyebrow" ] [ text "One clear learning loop" ]
                , h2 [] [ text "From unsure to able to explain it." ]
                ]
            , div [ class "stepGrid" ]
                (List.map stepCard steps)
            ]
        , section
            [ class "boundary" ]
            [ div []
                [ p [ class "eyebrow" ] [ text "Built for learning first" ]
                , h2 [] [ text "The lesson works without the blockchain." ]
                ]
            , div [ class "boundaryCopy" ]
                [ p [] [ text "Your questions, notes and answers stay out of PhysiChain. A future verified achievement may be recorded only with a clear, deliberate action." ]
                , button [ class "secondary focus", type_ "button", onClick ReportClicked ]
                    [ text "Report an incorrect explanation" ]
                ]
            ]
        , footer []
            [ strong [] [ text "PHYSI Learn" ]
            , span [] [ text "Learn first. Verify carefully. Record only what matters." ]
            ]
        ]


lessonPanel : Model -> Html Msg
lessonPanel model =
    if model.dbDown then
        div [ class "errorPanel" ]
            [ p [ class "errorPanelTitle" ] [ text "The lesson library is not responding right now." ]
            , p [ class "notice" ]
                [ text "This is usually a connection hiccup — nothing is lost. Check your connection, then try again." ]
            , button [ class "primary focus slim retryButton", type_ "button", onClick RetryClicked ]
                [ text "Try again" ]
            ]

    else
        case model.lessons of
            [] ->
                p [ class "notice" ]
                    [ text "No lessons published yet. Once an admin publishes lessons they will appear here." ]

            lessons ->
                ul [ class "lessonList" ]
                    (List.map lessonEntry lessons)


lessonEntry : Lesson -> Html Msg
lessonEntry lesson =
    li []
        [ a [ class "focus lessonEntry", href ("/lesson/" ++ lesson.slug) ]
            [ span [] [ text lesson.title ]
            , if lesson.topic == "" then
                text ""

              else
                span [ class "monoDim" ] [ text lesson.topic ]
            ]
        ]


stepCard : { number : String, title : String, copy : String } -> Html Msg
stepCard step =
    article [ class "step" ]
        [ span [ class "stepNumber" ] [ text step.number ]
        , h3 [] [ text step.title ]
        , p [] [ text step.copy ]
        ]

port module LessonFlow exposing (main)

import Browser
import Dict exposing (Dict)
import Html exposing (Html, button, div, header, input, label, li, main_, ol, p, span, section, strong, text, textarea, ul)
import Html.Attributes exposing (attribute, class, disabled, for, href, id, maxlength, placeholder, rows, type_, value)
import Html.Events exposing (onClick, onInput)
import Http
import Json.Decode as Decode
import Json.Encode as Encode



-- PORTS


port saveHandle : String -> Cmd msg


port clearHandle : () -> Cmd msg



-- FLAGS


type alias Flags =
    { lesson : Lesson
    , handle : String
    }


type alias Lesson =
    { slug : String
    , title : String
    , topic : String
    , understandMd : String
    , exploreMd : String
    , checkQuestion : String
    , checkKeywords : String
    , reviewMd : String
    }


lessonDecoder : Decode.Decoder Lesson
lessonDecoder =
    Decode.map8 Lesson
        (Decode.field "slug" Decode.string)
        (Decode.field "title" Decode.string)
        (Decode.field "topic" Decode.string)
        (Decode.field "understand_md" Decode.string)
        (Decode.field "explore_md" Decode.string)
        (Decode.field "check_question" Decode.string)
        (Decode.field "check_keywords" Decode.string)
        (Decode.field "review_md" Decode.string)


flagsDecoder : Decode.Decoder Flags
flagsDecoder =
    Decode.map2 Flags
        (Decode.field "lesson" lessonDecoder)
        (Decode.map (Maybe.withDefault "") (Decode.maybe (Decode.field "handle" Decode.string)))



-- MODEL


type Stage
    = Understand
    | Explore
    | Check
    | Review


stages : List Stage
stages =
    [ Understand, Explore, Check, Review ]


stageIndex : Stage -> Int
stageIndex s =
    case s of
        Understand ->
            0

        Explore ->
            1

        Check ->
            2

        Review ->
            3


stageFromIndex : Int -> Stage
stageFromIndex i =
    case i of
        1 ->
            Explore

        2 ->
            Check

        3 ->
            Review

        _ ->
            Understand


stageName : Stage -> String
stageName s =
    case s of
        Understand ->
            "Understand"

        Explore ->
            "Explore"

        Check ->
            "Check"

        Review ->
            "Review"


type alias TutorState =
    { open : Bool
    , question : String
    , reply : String
    , unverified : Bool
    , busy : Bool
    , error : String
    }


emptyTutor : TutorState
emptyTutor =
    { open = False, question = "", reply = "", unverified = False, busy = False, error = "" }


type alias Account =
    { handle : String
    , displayName : String
    }


type alias Model =
    { lesson : Lesson
    , stageIdx : Int
    , handle : String
    , answer : String
    , checkResult : Maybe Bool
    , account : Maybe Account
    , handleInput : String
    , editingHandle : Bool
    , tutor : Dict String TutorState
    }


init : Flags -> ( Model, Cmd Msg )
init flags =
    ( { lesson = flags.lesson
      , stageIdx = 0
      , handle = flags.handle
      , answer = ""
      , checkResult = Nothing
      , account = Nothing
      , handleInput = flags.handle
      , editingHandle = flags.handle == ""
      , tutor = Dict.empty
      }
    , Http.get
        { url = "/api/auth/me"
        , expect = Http.expectJson GotMe meDecoder
        }
    )


meDecoder : Decode.Decoder { ok : Bool, account : Maybe Account }
meDecoder =
    Decode.map2 (\ok account -> { ok = ok, account = account })
        (Decode.field "ok" Decode.bool)
        (Decode.maybe
            (Decode.map2 Account
                (Decode.field "handle" Decode.string)
                (Decode.field "display_name" Decode.string)
            )
        )


tutorResultDecoder : Decode.Decoder { ok : Bool, reply : String, unverified : Bool, error : String }
tutorResultDecoder =
    Decode.map4 TutorResult
        (Decode.field "ok" Decode.bool)
        (Decode.map (Maybe.withDefault "") (Decode.maybe (Decode.field "reply" Decode.string)))
        (Decode.map (Maybe.withDefault False) (Decode.maybe (Decode.field "unverified" Decode.bool)))
        (Decode.map (Maybe.withDefault "") (Decode.maybe (Decode.field "error" Decode.string)))


type alias TutorResult =
    { ok : Bool, reply : String, unverified : Bool, error : String }



-- UPDATE


type Msg
    = PrevStage
    | NextStage
    | SetAnswer String
    | SubmitCheck
    | GotMe (Result Http.Error { ok : Bool, account : Maybe Account })
    | TutorOpen Stage
    | TutorSetQuestion Stage String
    | TutorAsk Stage
    | TutorGot Stage (Result Http.Error TutorResult)
    | SetHandleInput String
    | SaveHandle
    | EditHandle
    | SignOut
    | SendFeedback String
    | NoOp


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        PrevStage ->
            goToStage (model.stageIdx - 1) model

        NextStage ->
            goToStage (model.stageIdx + 1) model

        SetAnswer v ->
            ( { model | answer = v }, Cmd.none )

        SubmitCheck ->
            let
                normalized =
                    String.toLower (String.trim model.answer)

                keywords =
                    model.lesson.checkKeywords
                        |> String.split ","
                        |> List.map (String.trim >> String.toLower)
                        |> List.filter (\k -> k /= "")

                ok =
                    List.any (\k -> String.contains k normalized) keywords
            in
            ( { model | checkResult = Just ok }
            , reportProgress model.handle model.lesson.slug "Check" (Just ok)
            )

        GotMe result ->
            case result of
                Ok payload ->
                    if payload.ok then
                        case payload.account of
                            Just acct ->
                                ( { model | account = Just acct, handle = acct.handle }, Cmd.none )

                            Nothing ->
                                ( model, Cmd.none )

                    else
                        ( model, Cmd.none )

                Err _ ->
                    ( model, Cmd.none )

        TutorOpen stage ->
            ( mapTutor stage (\t -> { t | open = True }) model, Cmd.none )

        TutorSetQuestion stage q ->
            ( mapTutor stage (\t -> { t | question = q }) model, Cmd.none )

        TutorAsk stage ->
            let
                tutor =
                    getTutor stage model
            in
            if String.trim tutor.question == "" then
                ( model, Cmd.none )

            else
                ( mapTutor stage (\t -> { t | busy = True, error = "", reply = "" }) model
                , Http.post
                    { url = "/api/ai/ask"
                    , body =
                        Http.jsonBody
                            (Encode.object
                                [ ( "slug", Encode.string model.lesson.slug )
                                , ( "stage", Encode.string (String.toLower (stageName stage)) )
                                , ( "question", Encode.string (String.slice 0 600 tutor.question) )
                                ]
                            )
                    , expect = Http.expectJson (TutorGot stage) tutorResultDecoder
                    }
                )

        TutorGot stage result ->
            case result of
                Err _ ->
                    ( mapTutor stage (\t -> { t | busy = False, error = "Could not reach the tutor." }) model
                    , Cmd.none
                    )

                Ok payload ->
                    if payload.ok then
                        ( mapTutor stage (\t -> { t | busy = False, reply = payload.reply, unverified = payload.unverified }) model
                        , Cmd.none
                        )

                    else
                        ( mapTutor stage
                            (\t ->
                                { t
                                    | busy = False
                                    , error =
                                        if payload.error == "" then
                                            "The tutor could not answer right now."

                                        else
                                            payload.error
                                }
                            )
                            model
                        , Cmd.none
                        )

        SetHandleInput v ->
            ( { model | handleInput = v }, Cmd.none )

        SaveHandle ->
            let
                clean =
                    model.handleInput
                        |> String.trim
                        |> String.replace "@" ""
                        |> String.slice 0 40
            in
            if clean == "" then
                ( model, Cmd.none )

            else
                ( { model | handle = clean, handleInput = clean, editingHandle = False }
                , saveHandle clean
                )

        EditHandle ->
            ( { model | editingHandle = True }, Cmd.none )

        SignOut ->
            ( { model | account = Nothing, handle = "", editingHandle = True }
            , Cmd.batch [ clearHandle (), Http.post { url = "/api/auth/logout", body = Http.emptyBody, expect = Http.expectWhatever (\_ -> NoOp) } ]
            )

        SendFeedback rating ->
            ( model
            , Http.post
                { url = "/api/feedback"
                , body =
                    Http.jsonBody
                        (Encode.object
                            [ ( "handle", Encode.string model.handle )
                            , ( "lessonSlug", Encode.string model.lesson.slug )
                            , ( "rating", Encode.string rating )
                            ]
                        )
                , expect = Http.expectWhatever (\_ -> NoOp)
                }
            )

        NoOp ->
            ( model, Cmd.none )


goToStage : Int -> Model -> ( Model, Cmd Msg )
goToStage next model =
    if next < 0 || next > 3 then
        ( model, Cmd.none )

    else
        ( { model | stageIdx = next }
        , reportProgress model.handle model.lesson.slug (stageName (stageFromIndex next)) Nothing
        )


reportProgress : String -> String -> String -> Maybe Bool -> Cmd Msg
reportProgress handle slug stage checkOk =
    if handle == "" then
        Cmd.none

    else
        Http.post
            { url = "/api/progress"
            , body =
                Http.jsonBody
                    (Encode.object
                        [ ( "handle", Encode.string handle )
                        , ( "lessonSlug", Encode.string slug )
                        , ( "stage", Encode.string stage )
                        , ( "checkOk"
                          , case checkOk of
                                Just b ->
                                    Encode.bool b

                                Nothing ->
                                    Encode.null
                          )
                        ]
                    )
            , expect = Http.expectWhatever (\_ -> NoOp)
            }


getTutor : Stage -> Model -> TutorState
getTutor stage model =
    Dict.get (stageName stage) model.tutor |> Maybe.withDefault emptyTutor


mapTutor : Stage -> (TutorState -> TutorState) -> Model -> Model
mapTutor stage f model =
    { model | tutor = Dict.update (stageName stage) (\existing -> Just (f (Maybe.withDefault emptyTutor existing))) model.tutor }


-- VIEW


view : Model -> Html Msg
view model =
    let
        stage =
            stageFromIndex model.stageIdx
    in
    div [ class "lessonFlow" ]
        [ div [ class "lessonMeta" ] [ handleChipView model ]
        , ol [ class "stageTrack", attribute "aria-label" "Lesson stages" ]
            (List.map (stageItem model.stageIdx) stages)
        , stageView stage model
        , div [ class "stageNav" ]
            [ button [ class "secondary focus slim", type_ "button", disabled (model.stageIdx == 0), onClick PrevStage ]
                [ text "← Back" ]
            , span [ class "monoDim" ] [ text (String.fromInt (model.stageIdx + 1) ++ " / 4") ]
            , button [ class "primary focus slim", type_ "button", disabled (model.stageIdx == 3), onClick NextStage ]
                [ text "Next →" ]
            ]
        , p [ class "notice" ]
            [ text "AI explanations can be wrong. Check important work against your course material or lecturer." ]
        ]


stageItem : Int -> Stage -> Html Msg
stageItem currentIdx s =
    let
        i =
            stageIndex s

        cls =
            if i == currentIdx then
                "current"

            else if i < currentIdx then
                "done"

            else
                ""
    in
    li [ class cls, attribute "aria-current" (if i == currentIdx then "step" else "") ]
        [ text (stageName s) ]


stageView : Stage -> Model -> Html Msg
stageView stage model =
    case stage of
        Understand ->
            section [ class "stageCard", attribute "aria-labelledby" "understand-h" ]
                ([ Html.h2 [ id "understand-h" ] [ text "Understand" ] ]
                    ++ paragraphsOrNotice model.lesson.understandMd "This part has not been written yet."
                )

        Explore ->
            section [ class "stageCard", attribute "aria-labelledby" "explore-h" ]
                ([ Html.h2 [ id "explore-h" ] [ text "Explore" ] ]
                    ++ paragraphsOrNotice model.lesson.exploreMd "This part has not been written yet."
                    ++ [ askTutorView model stage ]
                )

        Check ->
            section [ class "stageCard", attribute "aria-labelledby" "check-h" ]
                ([ Html.h2 [ id "check-h" ] [ text "Check" ]
                 , p [ class "checkQuestion" ] [ text model.lesson.checkQuestion ]
                 , label [ class "fieldLabel", for "answer" ] [ text "Your answer" ]
                 , textarea
                    [ id "answer"
                    , class "fieldInput focus"
                    , rows 3
                    , value model.answer
                    , onInput SetAnswer
                    ]
                    []
                 , button
                    [ class "primary focus slim"
                    , type_ "button"
                    , onClick SubmitCheck
                    , disabled (String.trim model.answer == "")
                    ]
                    [ text "Check my answer" ]
                 ]
                    ++ checkResultView model
                    ++ (if model.lesson.checkQuestion == "" then
                            [ p [ class "notice" ] [ text "No check question in this lesson yet." ] ]

                        else
                            []
                       )
                    ++ [ askTutorView model stage ]
                )

        Review ->
            section [ class "stageCard", attribute "aria-labelledby" "review-h" ]
                ([ Html.h2 [ id "review-h" ] [ text "Review" ] ]
                    ++ paragraphsOrNotice model.lesson.reviewMd "No review notes for this lesson yet."
                    ++ [ feedbackRow model ]
                    ++ [ askTutorView model stage ]
                )


checkResultView : Model -> List (Html Msg)
checkResultView model =
    case model.checkResult of
        Nothing ->
            []

        Just ok ->
            [ p
                [ attribute "role" "status"
                , class
                    (if ok then
                        "okText"

                     else
                        "retryText"
                    )
                ]
                [ text
                    (if ok then
                        "Good — that touches the right idea. Move on to Review."

                     else
                        "Not quite there yet. Re-read the Understand step and try again — you can also mark the lesson unhelpful below."
                    )
                ]
            ]


feedbackRow : Model -> Html Msg
feedbackRow model =
    div [ class "feedbackRow", attribute "aria-label" "Rate this lesson" ]
        ([ span [ class "monoDim" ] [ text "Was this lesson:" ] ]
            ++ List.map
                (\r ->
                    button [ class "secondary focus slim", type_ "button", onClick (SendFeedback r) ]
                        [ text r ]
                )
                [ "helpful", "unclear", "wrong" ]
        )


paragraphsOrNotice : String -> String -> List (Html Msg)
paragraphsOrNotice md notice =
    if md == "" then
        [ p [ class "notice" ] [ text notice ] ]

    else
        md
            |> String.split "\n\n"
            |> List.filter (\part -> String.trim part /= "")
            |> List.map (\part -> p [] [ text part ])



-- HANDLE CHIP


handleChipView : Model -> Html Msg
handleChipView model =
    case model.account of
        Just acct ->
            span [ class "handleChip" ]
                [ text "Learning as "
                , strong [] [ text ("@" ++ acct.handle) ]
                , text " · signed in "
                , button [ class "focus slim signOutLink", type_ "button", onClick SignOut ]
                    [ text "Sign out" ]
                ]

        Nothing ->
            if model.editingHandle then
                span [ class "handleChip editing" ]
                    [ label [ for "handle", class "monoDim" ] [ text "your handle" ]
                    , input
                        [ id "handle"
                        , class "fieldInput focus slim"
                        , value model.handleInput
                        , onInput SetHandleInput
                        , placeholder "e.g. tomori"
                        , maxlength 40
                        ]
                        []
                    , button
                        [ class "primary focus slim"
                        , type_ "button"
                        , onClick SaveHandle
                        , disabled (String.trim model.handleInput == "")
                        ]
                        [ text "Save" ]
                    , Html.a [ class "focus signInLink", href "/login" ] [ text "or sign in" ]
                    ]

            else
                span [ class "handleChip" ]
                    [ button [ class "focus", type_ "button", onClick EditHandle ]
                        [ text ("Learning as @" ++ model.handle) ]
                    , Html.a [ class "focus signInLink", href "/login" ] [ text "Sign in to keep progress" ]
                    ]



-- ASK TUTOR


askTutorView : Model -> Stage -> Html Msg
askTutorView model stage =
    let
        tutor =
            getTutor stage model
    in
    if not tutor.open then
        button [ class "secondary focus slim askToggle", type_ "button", onClick (TutorOpen stage) ]
            [ text "✦ Ask the tutor" ]

    else
        div [ class "askBox" ]
            ([ label [ class "fieldLabel", for ("ask-" ++ model.lesson.slug) ] [ text "Ask about this lesson" ]
             , textarea
                [ id ("ask-" ++ model.lesson.slug)
                , class "fieldInput focus"
                , rows 2
                , value tutor.question
                , onInput (TutorSetQuestion stage)
                , placeholder "e.g. why does the current drop if resistance rises?"
                , maxlength 600
                ]
                []
             , button
                [ class "primary focus slim"
                , type_ "button"
                , onClick (TutorAsk stage)
                , disabled (tutor.busy || String.trim tutor.question == "")
                ]
                [ text
                    (if tutor.busy then
                        "Thinking…"

                     else
                        "Ask"
                    )
                ]
             ]
                ++ (if tutor.error /= "" then
                        [ p [ attribute "role" "alert", class "notice" ] [ text tutor.error ] ]

                    else
                        []
                   )
                ++ (if tutor.reply /= "" then
                        [ div [ attribute "role" "status", class "askReply" ]
                            ((if tutor.unverified then
                                [ p [ class "notice" ]
                                    [ text "Parts of this answer go beyond the lesson — verify them with your coursemates or teacher." ]
                                ]

                              else
                                []
                             )
                                ++ (tutor.reply
                                        |> String.split "\n\n"
                                        |> List.filter (\part -> String.trim part /= "")
                                        |> List.map (\part -> p [] [ text part ])
                                   )
                            )
                        ]

                    else
                        []
                   )
            )


main : Program Flags Model Msg
main =
    Browser.element
        { init = init
        , view = view
        , update = update
        , subscriptions = \_ -> Sub.none
        }


port module LessonEditor exposing (main)

import Browser
import Html exposing (Html, a, button, div, header, input, label, main_, p, section, span, text, textarea)
import Html.Attributes exposing (attribute, class, for, href, id, placeholder, rel, target, type_, value)
import Html.Events exposing (onClick, onInput)
import Http
import Json.Decode as Decode
import Json.Encode as Encode
import Task
import Time



-- PORTS


port navigate : String -> Cmd msg



-- FLAGS


type alias Flags =
    { id : String }


flagsDecoder : Decode.Decoder Flags
flagsDecoder =
    Decode.map (\i -> { id = i }) (Decode.field "id" Decode.string)



-- DATA


type alias Lesson =
    { id : String
    , slug : String
    , title : String
    , topic : String
    , status : String
    , understandMd : String
    , exploreMd : String
    , checkQuestion : String
    , checkKeywords : String
    , reviewMd : String
    }


type alias Draft =
    { title : String
    , understandMd : String
    , exploreMd : String
    , checkQuestion : String
    , checkKeywords : String
    , reviewMd : String
    , unverified : Bool
    }


lessonDecoder : Decode.Decoder Lesson
lessonDecoder =
    Decode.map2
        (\head tail ->
            { id = head.id
            , slug = head.slug
            , title = head.title
            , topic = head.topic
            , status = head.status
            , understandMd = head.understandMd
            , exploreMd = head.exploreMd
            , checkQuestion = tail.q
            , checkKeywords = tail.k
            , reviewMd = tail.r
            }
        )
        (Decode.map7
            (\id slug title topic status understandMd exploreMd ->
                { id = id
                , slug = slug
                , title = title
                , topic = topic
                , status = status
                , understandMd = understandMd
                , exploreMd = exploreMd
                }
            )
            (Decode.field "id" Decode.string)
            (Decode.field "slug" Decode.string)
            (Decode.field "title" Decode.string)
            (Decode.field "topic" Decode.string)
            (Decode.field "status" Decode.string)
            (Decode.field "understand_md" Decode.string)
            (Decode.field "explore_md" Decode.string)
        )
        (Decode.map3
            (\q k r -> { q = q, k = k, r = r })
            (Decode.field "check_question" Decode.string)
            (Decode.field "check_keywords" Decode.string)
            (Decode.field "review_md" Decode.string)
        )


draftDecoder : Decode.Decoder Draft
draftDecoder =
    Decode.map2
        (\head tail ->
            { title = head.title
            , understandMd = head.understandMd
            , exploreMd = head.exploreMd
            , checkQuestion = tail.q
            , checkKeywords = tail.k
            , reviewMd = tail.r
            , unverified = False
            }
        )
        (Decode.map3
            (\title understandMd exploreMd ->
                { title = title
                , understandMd = understandMd
                , exploreMd = exploreMd
                }
            )
            (Decode.field "title" Decode.string)
            (Decode.field "understand_md" Decode.string)
            (Decode.field "explore_md" Decode.string)
        )
        (Decode.map3
            (\q k r -> { q = q, k = k, r = r })
            (Decode.field "check_question" Decode.string)
            (Decode.field "check_keywords" Decode.string)
            (Decode.field "review_md" Decode.string)
        )


draftResponseDecoder : Decode.Decoder Draft
draftResponseDecoder =
    Decode.map2
        (\d unverified ->
            { d | unverified = unverified }
        )
        (Decode.field "draft" draftDecoder)
        (Decode.field "unverified" Decode.bool)


type Loaded a
    = Data a
    | Rejected String


softDecoder : Decode.Decoder a -> Decode.Decoder (Loaded a)
softDecoder inner =
    Decode.oneOf
        [ Decode.field "ok" Decode.bool
            |> Decode.andThen
                (\ok ->
                    if ok then
                        Decode.map Data inner

                    else
                        Decode.fail "not ok"
                )
        , Decode.map Rejected (Decode.field "error" Decode.string)
        ]



-- MODEL


type Remote
    = Loading
    | NotFound
    | Loaded Lesson


type Field
    = Title
    | Topic
    | Understand
    | Explore
    | CheckQuestion
    | CheckKeywords
    | Review


type alias Model =
    { lessonId : String
    , remote : Remote
    , saving : Bool
    , savedAt : Maybe String
    , saveError : String
    , drafting : Bool
    , draftMsg : String
    }


init : Flags -> ( Model, Cmd Msg )
init flags =
    ( { lessonId = flags.id
      , remote = Loading
      , saving = False
      , savedAt = Nothing
      , saveError = ""
      , drafting = False
      , draftMsg = ""
      }
    , Http.get
        { url = "/api/admin/lessons/" ++ flags.id
        , expect = Http.expectJson GotLesson (softDecoder (Decode.field "lesson" lessonDecoder))
        }
    )



-- UPDATE


type Msg
    = GotLesson (Result Http.Error (Loaded Lesson))
    | FieldChanged Field String
    | DraftRequested
    | GotDraft (Result Http.Error (Loaded Draft))
    | SaveRequested String
    | GotSave (Result Http.Error (Loaded Lesson))
    | GotStamp String
    | Navigate String


getField : Field -> Lesson -> String
getField field lesson =
    case field of
        Title ->
            lesson.title

        Topic ->
            lesson.topic

        Understand ->
            lesson.understandMd

        Explore ->
            lesson.exploreMd

        CheckQuestion ->
            lesson.checkQuestion

        CheckKeywords ->
            lesson.checkKeywords

        Review ->
            lesson.reviewMd


setField : Field -> String -> Lesson -> Lesson
setField field v lesson =
    case field of
        Title ->
            { lesson | title = v }

        Topic ->
            { lesson | topic = v }

        Understand ->
            { lesson | understandMd = v }

        Explore ->
            { lesson | exploreMd = v }

        CheckQuestion ->
            { lesson | checkQuestion = v }

        CheckKeywords ->
            { lesson | checkKeywords = v }

        Review ->
            { lesson | reviewMd = v }


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        GotLesson (Ok (Data lesson)) ->
            ( { model | remote = Loaded lesson }, Cmd.none )

        GotLesson _ ->
            ( { model | remote = NotFound }, Cmd.none )

        FieldChanged field v ->
            case model.remote of
                Loaded lesson ->
                    ( { model | remote = Loaded (setField field v lesson), saveError = "" }, Cmd.none )

                _ ->
                    ( model, Cmd.none )

        DraftRequested ->
            case model.remote of
                Loaded lesson ->
                    if String.trim lesson.topic == "" then
                        ( { model | draftMsg = "Write the topic first — the tutor drafts from it." }, Cmd.none )

                    else if model.drafting then
                        ( model, Cmd.none )

                    else
                        ( { model | drafting = True, draftMsg = "" }
                        , Http.post
                            { url = "/api/ai/draft"
                            , body = Http.jsonBody (encodeTopic lesson.topic)
                            , expect = draftExpect
                            }
                        )

                _ ->
                    ( model, Cmd.none )

        GotDraft (Ok (Data draft)) ->
            case model.remote of
                Loaded lesson ->
                    ( { model
                        | remote =
                            Loaded
                                { lesson
                                    | title = draft.title
                                    , understandMd = draft.understandMd
                                    , exploreMd = draft.exploreMd
                                    , checkQuestion = draft.checkQuestion
                                    , checkKeywords = draft.checkKeywords
                                    , reviewMd = draft.reviewMd
                                }
                        , drafting = False
                        , draftMsg =
                            if draft.unverified then
                                "Draft ready — it flagged parts it could not ground in real sources. Read every line before saving."

                            else
                                "Draft ready. Read every line before saving — you publish it, not the tutor."
                        }
                      , Cmd.none
                      )

                _ ->
                    ( { model | drafting = False }, Cmd.none )

        GotDraft (Ok (Rejected error)) ->
            ( { model | drafting = False, draftMsg = error }, Cmd.none )

        GotDraft (Err error) ->
            ( { model | drafting = False, draftMsg = draftErrorMessage error }, Cmd.none )

        SaveRequested status ->
            case model.remote of
                Loaded lesson ->
                    if model.saving then
                        ( model, Cmd.none )

                    else
                        ( { model | saving = True, saveError = "" }
                        , Http.request
                            { method = "PUT"
                            , url = "/api/admin/lessons/" ++ lesson.id
                            , headers = []
                            , body = Http.jsonBody (encodeSave lesson status)
                            , expect = Http.expectJson GotSave (softDecoder (Decode.field "lesson" lessonDecoder))
                            , timeout = Nothing
                            , tracker = Nothing
                            }
                        )

                _ ->
                    ( model, Cmd.none )

        GotSave (Ok (Data lesson)) ->
            ( { model | remote = Loaded lesson, saving = False }
            , Task.perform GotStamp (Task.map2 formatClock Time.here Time.now)
            )

        GotSave (Ok (Rejected error)) ->
            ( { model | saving = False, saveError = error }, Cmd.none )

        GotSave _ ->
            ( { model | saving = False, saveError = "Save failed." }, Cmd.none )

        GotStamp stamp ->
            ( { model | savedAt = Just stamp }, Cmd.none )

        Navigate url ->
            ( model, navigate url )


draftErrorMessage : Http.Error -> String
draftErrorMessage error =
    case error of
        Http.BadBody message ->
            message

        Http.NetworkError ->
            "Drafting failed — could not reach the tutor."

        Http.Timeout ->
            "Drafting timed out — try again."

        Http.BadStatus _ ->
            "Drafting failed."

        Http.BadUrl _ ->
            "Drafting failed."


encodeTopic : String -> Encode.Value
encodeTopic topic =
    Encode.object [ ( "topic", Encode.string topic ) ]


draftExpect : Http.Expect Msg
draftExpect =
    Http.expectStringResponse GotDraft <|
        \response ->
            case response of
                Http.GoodStatus_ _ body ->
                    Result.mapError (Decode.errorToString >> Http.BadBody)
                        (Decode.decodeString (softDecoder draftResponseDecoder) body)

                Http.BadStatus_ _ body ->
                    Err (Http.BadBody (draftErrorFrom body))

                Http.BadUrl_ url ->
                    Err (Http.BadUrl url)

                Http.Timeout_ ->
                    Err Http.Timeout

                Http.NetworkError_ ->
                    Err Http.NetworkError


draftErrorFrom : String -> String
draftErrorFrom body =
    case Decode.decodeString (Decode.field "error" Decode.string) body of
        Ok error ->
            error

        Err _ ->
            "Drafting failed."


encodeSave : Lesson -> String -> Encode.Value
encodeSave lesson status =
    Encode.object
        [ ( "title", Encode.string lesson.title )
        , ( "topic", Encode.string lesson.topic )
        , ( "understand_md", Encode.string lesson.understandMd )
        , ( "explore_md", Encode.string lesson.exploreMd )
        , ( "check_question", Encode.string lesson.checkQuestion )
        , ( "check_keywords", Encode.string lesson.checkKeywords )
        , ( "review_md", Encode.string lesson.reviewMd )
        , ( "status", Encode.string status )
        ]


formatClock : Time.Zone -> Time.Posix -> String
formatClock zone posix =
    String.fromInt (Time.toHour zone posix)
        ++ ":"
        ++ pad2 (Time.toMinute zone posix)
        ++ ":"
        ++ pad2 (Time.toSecond zone posix)


pad2 : Int -> String
pad2 n =
    if n < 10 then
        "0" ++ String.fromInt n

    else
        String.fromInt n



-- VIEW


fieldView : Field -> String -> String -> String -> Bool -> String -> String -> Html Msg
fieldView field fieldId labelText inputClass tall placeholderText current =
    div []
        [ label [ class "fieldLabel", for fieldId ] [ text labelText ]
        , if tall then
            textarea
                [ id fieldId
                , class ("fieldInput focus " ++ inputClass)
                , placeholder placeholderText
                , value current
                , onInput (FieldChanged field)
                ]
                []

          else
            input
                [ id fieldId
                , class ("fieldInput focus " ++ inputClass)
                , type_ "text"
                , placeholder placeholderText
                , value current
                , onInput (FieldChanged field)
                ]
                []
        ]


view : Model -> Html Msg
view model =
    case model.remote of
        Loading ->
            main_ [ class "pageWrap" ]
                [ p [ class "notice" ] [ text "Loading…" ] ]

        NotFound ->
            main_ [ class "pageWrap" ]
                [ header [ class "topbar" ]
                    [ a [ class "brand focus", href "/admin", attribute "aria-label" "Back to admin", onClick (Navigate "/admin") ]
                        [ span [ class "brandMark", attribute "aria-hidden" "true" ] [ text "P" ]
                        , span [] [ text "PHYSI Learn" ]
                        ]
                    , span [ class "ecosystem" ] [ text "Admin" ]
                    ]
                , section [ class "adminCard" ]
                    [ Html.h1 [] [ text "Lesson not found" ]
                    , p []
                        [ text "It may have been deleted. "
                        , a [ class "focus", href "/admin", onClick (Navigate "/admin") ] [ text "Back to admin." ]
                        ]
                    ]
                ]

        Loaded lesson ->
            main_ [ class "pageWrap" ]
                [ header [ class "topbar" ]
                    [ a [ class "brand focus", href "/admin", attribute "aria-label" "Back to admin", onClick (Navigate "/admin") ]
                        [ span [ class "brandMark", attribute "aria-hidden" "true" ] [ text "P" ]
                        , span [] [ text "PHYSI Learn" ]
                        ]
                    , span [ class "ecosystem" ] [ text ("Editing · " ++ lesson.status) ]
                    ]
                , section [ class "adminCard" ]
                    [ div [ class "editorHead" ]
                        [ Html.h1 [] [ text lesson.title ]
                        , span [ class "monoDim" ] [ text ("/" ++ lesson.slug) ]
                        ]
                    , div [ class "draftRow" ]
                        [ button
                            [ type_ "button"
                            , class "secondary focus slim"
                            , onClick DraftRequested
                            , Html.Attributes.disabled model.drafting
                            ]
                            [ text (if model.drafting then "Drafting…" else "✦ Draft from topic") ]
                        , span [ class "monoDim" ]
                            [ text "The tutor writes a draft from the topic above. It never saves or publishes — you do." ]
                        ]
                    , if model.draftMsg /= "" then
                        p [ class "notice" ] [ text model.draftMsg ]

                      else
                        text ""
                    , div [ class "editorGrid" ]
                        [ fieldView Title "title" "Title" "" False "" lesson.title
                        , fieldView Topic "topic" "Topic" "" False "e.g. Ohm's law — what voltage actually does" lesson.topic
                        , fieldView Understand "understand" "1 · Understand" "tall" True "The short explanation of the idea, in plain words." lesson.understandMd
                        , fieldView Explore "explore" "2 · Explore" "tall" True "A worked example. What should the learner try changing?" lesson.exploreMd
                        , fieldView CheckQuestion "check" "3 · Check question" "" True "One question that tests understanding, not memory." lesson.checkQuestion
                        , fieldView CheckKeywords "keywords" "Check keywords (comma-separated)" "" False "e.g. voltage, push, potential difference" lesson.checkKeywords
                        , fieldView Review "review" "4 · Review" "tall" True "What to revisit, and where to go next." lesson.reviewMd
                        ]
                    , div [ class "actionRow" ]
                        [ button
                            [ class "secondary focus slim"
                            , type_ "button"
                            , Html.Attributes.disabled model.saving
                            , onClick (SaveRequested "draft")
                            ]
                            [ text "Save draft" ]
                        , button
                            [ class "primary focus slim"
                            , type_ "button"
                            , Html.Attributes.disabled model.saving
                            , onClick (SaveRequested "published")
                            ]
                            [ text "Save & publish" ]
                        , if lesson.status == "published" then
                            a
                                [ class "focus viewLink"
                                , href ("/lesson/" ++ lesson.slug)
                                , target "_blank"
                                , rel "noopener noreferrer"
                                ]
                                [ text "View lesson →" ]

                          else
                            text ""
                        , case model.savedAt of
                            Just stamp ->
                                span [ class "monoDim" ] [ text ("Saved at " ++ stamp) ]

                            Nothing ->
                                text ""
                        , if model.saveError /= "" then
                            span [ class "errorText", attribute "role" "alert" ] [ text model.saveError ]

                          else
                            text ""
                        ]
                    ]
                ]



-- SUBSCRIPTIONS


subscriptions : Model -> Sub Msg
subscriptions _ =
    Sub.none



-- MAIN


main : Program Flags Model Msg
main =
    Browser.element
        { init = init
        , view = view
        , update = update
        , subscriptions = subscriptions
        }
